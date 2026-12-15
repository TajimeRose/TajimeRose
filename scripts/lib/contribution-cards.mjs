import sharp from "sharp";
import { escapeXml as esc } from "./xml.mjs";
import { longestRun } from "./contribution-data.mjs";

const width = 480;
const themes = {
  dark: { bg: "#0d1117", ink: "#f0f6fc", sub: "#9198a1", rim: "#30363d", levels: ["#161b22", "#0e4429", "#006d32", "#26a641", "#39d353"], colors: ["#39d353", "#79c0ff", "#d2a8ff", "#ffa657", "#ff7b72", "#8b949e"] },
  light: { bg: "#ffffff", ink: "#1f2328", sub: "#59636e", rim: "#d1d9e0", levels: ["#eff2f5", "#aceebb", "#4ac26b", "#2da44e", "#116329"], colors: ["#116329", "#0969da", "#8250df", "#9a6700", "#cf222e", "#59636e"] },
};
const font = {
  A:[14,17,17,31,17,17,17], E:[31,16,16,30,16,16,31], I:[31,4,4,4,4,4,31], J:[7,2,2,2,18,18,12], M:[17,27,21,21,17,17,17],
  O:[14,17,17,17,17,17,14], R:[30,17,17,30,20,18,17], S:[15,16,16,14,1,1,30], T:[31,4,4,4,4,4,4],
};
const rect = (x,y,w,h,fill,r=2) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
const text = (x,y,value,fill,size=16,attrs="") => `<text x="${x}" y="${y}" fill="${fill}" font-size="${size}" ${attrs}>${esc(String(value))}</text>`;
const number = value => value.toLocaleString("en-US");
const bold = 'font-weight="700"';
const middle = 'text-anchor="middle"';
const right = 'text-anchor="end"';
const group = (content, delay=0, mode="rise") => `<g class="${mode}" style="animation-delay:${delay}ms">${content}</g>`;
const tiles = (rows, cols, fn) => Array.from({ length: rows * cols }, (_, i) => fn(i % cols, Math.floor(i / cols), i)).join("");
const mono = 'font-family="ui-monospace,SFMono-Regular,Consolas,monospace"';

function card(p, height, title, description, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title desc" font-family="system-ui,-apple-system,sans-serif"><title id="title">${esc(title)}</title><desc id="desc">${esc(description)}</desc>
<style>@keyframes rise{0%,2%{opacity:0;transform:translateY(8px)}10%,83%{opacity:1;transform:translateY(0)}94%,100%{opacity:0}}@keyframes blink{0%,9%,94%,100%{opacity:0}18%,83%{opacity:1}}@keyframes flip{0%,2%{opacity:0;transform:scaleY(.1)}11%,83%{opacity:1;transform:scaleY(1)}94%,100%{opacity:0}}@keyframes noise{0%,100%{opacity:1}25%,83%{opacity:0}}@media(prefers-reduced-motion:no-preference){.rise,.blink,.flip,.noise{animation:8s infinite both}.rise{animation-name:rise}.blink{animation-name:blink}.flip{transform-box:fill-box;transform-origin:center;animation-name:flip}.noise{animation-name:noise}}@media(prefers-reduced-motion:reduce){.noise{display:none}}</style>
<rect x=".5" y=".5" width="479" height="${height-1}" rx="12" fill="${p.bg}" stroke="${p.rim}"/>${body}</svg>\n`;
}

export async function sampleAvatar(source) {
  const { data, info } = await sharp(source, { limitInputPixels: 20e6 }).rotate().flatten({ background: "#fff" })
    .resize(40, 40, { fit: "cover", position: "attention" }).greyscale().normalise().raw().toBuffer({ resolveWithObject: true });
  return Array.from({ length: 1600 }, (_, i) => Math.min(4, Math.floor((255 - data[i * info.channels]) * 5 / 256)));
}

function header(p, profile, pixels) {
  const title = profile.name.toUpperCase();
  const bitmapped = [...title].every(c => c === ' ' || font[c]) && title.length <= 11;
  const pitch = 5;
  const graph = bitmapped ? tiles(7, title.length * 6 - 1, (x,y) => {
    const lit = font[title[Math.floor(x/6)]]?.[y] & (16 >> (x%6));
    const pos = [164+x*pitch, 57+y*pitch, 4, 4];
    return rect(...pos, p.levels[0], 1) + (lit ? group(rect(...pos, p.levels[4], 1), 140+13*x, "blink") :
      ((x*31+y*17)%7 < 2 ? group(rect(...pos, p.levels[(x+y)%3+1], 1), 0, "noise") : ""));
  }) : text(164,84,profile.name,p.ink,30,bold);
  let portrait = "";
  for (let y = 0; y < 40; y++) {
    const row = tiles(1,40,(x) => rect(18+x*3.2,18+y*3.2,2.8,2.8,p.levels[pixels[y*40+x]],.55));
    portrait += group(row, (y%10)*45, "blink");
  }
  return card(p,164,profile.name,`${profile.headline} - ${profile.affiliation}, ${profile.location}. A 40 by 40 portrait.`, portrait +
    text(164,39,`@${profile.username}`,p.sub,14,mono) + graph +
    text(164,117,profile.headline,p.ink,19,bold) + text(164,140,`${profile.affiliation}  /  ${profile.location}`,p.sub,14));
}

function wrap(value, columns) {
  const lines = [""];
  for (const word of value.split(/\s+/)) {
    const i = lines.length - 1;
    if (lines[i] && lines[i].length + word.length + 1 > columns) lines.push(word);
    else lines[i] += (lines[i] ? " " : "") + word;
  }
  return lines;
}

function about(p, config) {
  const entries = [...config.profile.about, config.research.direction];
  let y = 54;
  const body = entries.map((value, i) => {
    const lines = wrap(value, 49);
    const row = rect(24,y-10,9,9,p.levels[4]) +
      (i < entries.length-1 ? rect(27.5,y-1,2,lines.length*20-1,p.levels[2],1) : "") +
      lines.map((line,j) => text(44,y+j*20,line,p.ink,tagSize,mono)).join("");
    y += lines.length*20+8;
    return group(row, i*210);
  }).join("");
  return card(p,y+7,"About",entries.join(" "),text(22,28,"$ git log --oneline",p.colors[0],15,`${mono} ${bold}`)+body);
}
const tagSize = 14;

function stack(p, stack, logos) {
  const cols = 4;
  return card(p,54+Math.ceil(stack.length/cols)*61,"Tech stack",stack.join(", "),stack.map((label,i) => {
    const x=16+i%cols*114, y=15+Math.floor(i/cols)*61;
    const path=logos[label];
    const icon = path ? `<path d="${path}" transform="translate(${x+43},${y+6})" fill="${p.colors[0]}"/>` : rect(x+51,y+12,8,8,p.levels[3]);
    return group(rect(x,y,106,53,p.levels[0],5)+icon+text(x+53,y+45,label,p.ink,13,middle),45*i,"flip");
  }).join("") + text(20,Math.ceil(stack.length/cols)*61+37,"Languages & tools",p.sub,13));
}

function stats(p, stats) {
  return card(p,167,"Public GitHub stats",stats.map(([label,n])=>`${label}: ${number(n)}`).join(", "),stats.map(([label,n],i) => {
    const x=53+i*93;
    const max = Math.max(1, ...stats.map(([,n])=>n));
    const visible = n ? Math.max(1,Math.round(7*Math.log1p(n)/Math.log1p(max))) : 0;
    return tiles(7,4,(col,row)=>rect(x-23+col*12,33+row*12,10,10,p.levels[0])) +
      tiles(visible,4,(col,row)=>group(rect(x-23+col*12,105-row*12,10,10,p.levels[row>3?4:3]),row*85+i*45)) +
      text(x,27,number(n),p.ink,18,`${middle} ${bold}`) + text(x,140,label,p.sub,15,middle);
  }).join(""));
}

function languages(p, languages) {
  const cells=languages.flatMap((row,i)=>Array(row.percent).fill(i));
  return card(p,154,"Public repository languages",languages.map(row=>`${row.name} ${row.percent}%`).join(", ") || "No language data",
    tiles(4,25,(x,y,i)=>rect(18+x*18,17+y*18,15,15,p.levels[0])+ (cells[i] === undefined ? "" : group(rect(18+x*18,17+y*18,15,15,p.colors[cells[i]]), i*8,"blink"))) +
    (languages.length ? languages.map(({name,percent},i)=>{
      const x=18+i%3*151,y=106+Math.floor(i/3)*23;
      return rect(x,y-10,10,10,p.colors[i])+text(x+15,y,`${name} ${percent}%`,p.ink,14);
    }).join("") : text(18,116,"No language data",p.sub)));
}

function streak(p, days) {
  const {start,length}=longestRun(days);
  const offset=new Date(days[0].date).getUTCDay();
  const marks=days.map((day,i)=>{
    const j=i+offset, x=18+Math.floor(j/7)*8.3,y=54+(j%7)*9.5;
    return rect(x,y,7.1,8.1,p.levels[day.level],1)+ (i>=start && i<start+length ? group(rect(x,y,7.1,8.1,p.colors[1],1),Math.min(1700,(i-start)*28),"blink") : "");
  }).join("");
  const range=`${days[0].date} to ${days.at(-1).date}`;
  const total=days.reduce((sum,day)=>sum+day.count,0);
  return card(p,151,"Contribution streak",`${number(total)} contributions, ${length}-day longest streak; ${range}`,text(18,31,`${length} days`,p.ink,22,bold)+
    text(101,30,"longest streak",p.sub,14)+text(462,30,`${number(total)} contributions`,p.ink,15,right)+marks+text(18,137,range,p.sub,13,mono));
}

function project(p,{name,focus,heroLabel,summary},i) {
  const lines=wrap(summary,56);
  return card(p,107+lines.length*18,name,summary,rect(18,18,9,9,p.levels[4])+text(34,26,`0${i+1}  /  ${heroLabel}`,p.colors[0],13,mono)+
    text(18,56,name,p.ink,23,bold)+text(462,56,"View repo →",p.sub,14,right)+text(18,80,focus,p.sub,14)+
    group(lines.map((line,j)=>text(18,104+j*18,line,p.ink,14)).join(""),100));
}

function footer(p, value) {
  return card(p,110,"Git push",`${value} - Everything up-to-date`, text(18,29,"$ git push origin main",p.colors[0],15,mono)+
    tiles(1,37,x=>rect(18+x*12,41,10,10,p.levels[0])+group(rect(18+x*12,41,10,10,p.levels[x%3+2]),x*35,"blink"))+
    group(text(18,74,"Everything up-to-date",p.ink,15,mono),1300)+text(18,95,value,p.sub,13));
}

export function renderCards(config,data,pixels,logos={}) {
  return Object.entries(themes).flatMap(([theme,p])=>Object.entries({
    header:header(p,config.profile,pixels), about:about(p,config), stack:stack(p,config.techStack,logos),
    stats:stats(p,data.stats), languages:languages(p,data.languages), streak:streak(p,data.days),
    ...Object.fromEntries(config.projects.slice(0,4).map((item,i)=>[`project-${i+1}`,project(p,item,i)])),
    ...Object.fromEntries(config.links.map(({label},i)=>[`link-${i+1}`,card(p,55,label,label,
      rect(18,19,16,16,p.levels[0],3)+group(rect(18,19,16,16,p.levels[4],3),i*90,"blink")+text(47,33,label,p.ink,17,bold)+text(461,33,"↗",p.colors[0],18,right))])),
    footer:footer(p,config.footer),
  }).map(([id,svg])=>[`${id}-${theme}.svg`,svg]));
}
