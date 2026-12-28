const feeds = [
  {name:"BleepingComputer",url:"https://www.bleepingcomputer.com/feed/"},
  {name:"KrebsOnSecurity",url:"https://krebsonsecurity.com/feed/"}
];
const publisher = document.querySelector("#publisher");
const refresh = document.querySelector("#refresh");
const statusLine = document.querySelector("#status");
const dateFormat = new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",year:"numeric"});
function parse(items,feed){
  const stories = [];
  for (const item of items) {
    try {
      const url = new URL(item.link);
      const date = new Date(item.pubDate.replace(" ","T").replace(/(T\d\d:\d\d:\d\d)$/,"$1Z"));
      if(url.origin !== new URL(feed.url).origin || !Number.isFinite(+date) || !item.title.trim()) continue;
      stories.push({url,date,title:item.title});
    } catch { continue; }
  }
  return stories;
}
function render(){
  const rows = [];
  for (const feed of feeds){
    if(publisher.value && publisher.value!==feed.name) continue;
    for(const story of feed.items){
      const row = document.createElement("a");
      row.href = story.url.href;
      const meta = document.createElement("span");
      meta.textContent = feed.name + (feed.saved ? " · Saved" : "");
      const time = document.createElement("time");
      time.dateTime = story.date.toISOString();
      time.textContent = dateFormat.format(story.date);
      const title = document.createElement("strong");
      title.textContent = story.title;
      row.append(meta,title,time);
      rows.push({row,date:story.date});
    }
  }
  document.querySelector("#news").replaceChildren(...rows.sort((a,b)=>b.date-a.date).map(x=>x.row));
}
async function update(){
  refresh.disabled = true;
  statusLine.textContent = "Checking both feeds…";
  const results = await Promise.allSettled(feeds.map(async feed=>{
    const response = await fetch("https://api.rss2json.com/v1/api.json?rss_url="+encodeURIComponent(feed.url),{signal:AbortSignal.timeout(10000),cache:"no-store",referrerPolicy:"no-referrer"});
    if(!response.ok) throw Error();
    const items = parse((await response.json()).items,feed);
    if(!items.length || items[0].date < feed.items[0].date) throw Error();
    feed.items = items;
    feed.saved = false;
  }));
  render();
  const failed = feeds.filter((_,i)=>results[i].status==="rejected");
  statusLine.textContent = failed.length ? "Couldn’t refresh "+failed.map(f=>f.name).join(" or ")+". Showing available headlines." : "Both feeds checked at "+new Date().toLocaleTimeString();
  refresh.disabled = false;
}
for(const feed of feeds){
  feed.items = parse(window.savedNews,feed);
  feed.saved = true;
}
publisher.onchange = render;
refresh.onclick = update;
render();
update();
