// Node 22, read-only scheduled market screen. No secrets or wallet.
import fs from 'node:fs/promises';
const queries=['WETH USDC','cbBTC USDC','AERO USDC','DAI USDC','EURC USDC','USDbC USDC','LINK USDC','DEGEN USDC','BRETT USDC','WELL USDC','COMP USDC','UNI USDC','MORPHO USDC','USDT USDC'];
const U='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913';
const results=await Promise.allSettled(queries.map(async q=>{const r=await fetch('https://api.dexscreener.com/latest/dex/search/?q='+encodeURIComponent(q),{signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('HTTP '+r.status);return (await r.json()).pairs||[]}));
const good=results.filter(x=>x.status==='fulfilled');
const pools=[...new Map(good.flatMap(x=>x.value).filter(p=>p.chainId==='base').map(p=>[p.pairAddress,p])).values()];
const groups=new Map();
for(const p of pools){const a=p.baseToken?.address?.toLowerCase(),b=p.quoteToken?.address?.toLowerCase(),n=Number(p.priceNative),l=Number(p.liquidity?.usd);if(a!==U&&b!==U||!(n>0&&l>=100000&&Number(p.volume?.h24)>=1000&&Number(p.txns?.h1?.buys||0)+Number(p.txns?.h1?.sells||0)>0))continue;const t=a===U?b:a;if(!/^0x[0-9a-f]{40}$/.test(t||''))continue;const price=a===U?1/n:n;if(!Number.isFinite(price)||price<=0)continue;const x={price,l,symbol:a===U?p.quoteToken.symbol:p.baseToken.symbol,dex:p.dexId,id:p.pairAddress};if(!groups.has(t))groups.set(t,[]);groups.get(t).push(x)}
const routes=[];
for(const ps of groups.values())for(const a of ps)for(const b of ps){if(a.id===b.id||a.price>=b.price)continue;const pnl=q=>{const x=a.l/2,y=x/a.price,u=b.l/2/b.price,v=b.l/2,k=.997,t=y*q*k/(x+q*k);return v*t*k/(u+t*k)-q*1.0005-2};let lo=0,hi=1e6;for(let i=0;i<60;i++){const x=(2*lo+hi)/3,y=(lo+2*hi)/3;if(pnl(x)<pnl(y))lo=x;else hi=y}const q=(lo+hi)/2;routes.push({symbol:a.symbol,buy:a.dex,sell:b.dex,input:q,net:pnl(q)})}
routes.sort((a,b)=>b.net-a.net);
let history=[];try{history=JSON.parse(await fs.readFile('cloud-results.json','utf8')).history||[]}catch{}
const snapshot={timestamp:new Date().toISOString(),status:good.length===queries.length?'ok':good.length?'partial':'failed',searches:good.length,queries:queries.length,pools:pools.length,routes:routes.length,best:routes[0]||null,hits:routes.filter(x=>x.net>=5000).slice(0,20)};
history=[snapshot,...history].slice(0,48);
await fs.writeFile('cloud-results.json',JSON.stringify({...snapshot,history},null,2)+'\n');
console.log(JSON.stringify(snapshot));
