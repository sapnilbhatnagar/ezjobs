import { useEffect, useRef, useState } from "react";
import type { Visual } from "../../shared/marketing";

async function image(src: string) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

const artwork = ["/marketing-office.webp", "/marketing-city.webp", "/marketing-sf.webp"];

async function paint(canvas: HTMLCanvasElement, visual: Visual, source: string) {
  const [art, mark] = await Promise.all([
    image(source), image("/ezjobs-mark.svg?v=gold-2"),
    document.fonts.load("550 54px AdminTitle"), document.fonts.load("600 30px AdminSans"),
    document.fonts.load("640 48px AdminBrand"),
  ]);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fbf5eb";
  ctx.fillRect(0, 0, 1200, 750);
  ctx.drawImage(art, 600, 0, 600, 750);
  ctx.drawImage(mark, 50, 48, 46, 46);
  ctx.fillStyle = "#292a24";
  ctx.font = "640 48px AdminBrand";
  ctx.fillText("EzJobs", 108, 90);
  ctx.fillStyle = "#775631";
  ctx.font = "550 25px AdminSans";
  ctx.fillText(visual.date.toUpperCase(), 50, 178, 500);
  ctx.fillStyle = "#1c403b";
  ctx.font = "600 135px AdminTitle";
  ctx.fillText(visual.value, 42, 322, 508);
  ctx.fillStyle = "#292a24";
  ctx.font = "510 49px AdminTitle";
  const lines: string[] = [];
  for (const word of visual.label.replace(/New York|San Francisco/g, name => name.replace(" ", "\u00a0")).split(" ")) {
    const last = lines.at(-1);
    if (!last || ctx.measureText(last + " " + word).width > 500) lines.push(word);
    else lines[lines.length-1] += " " + word;
  }
  const step = Math.min(61, 180/lines.length);
  ctx.font = "510 " + Math.min(49, step * 0.84) + "px AdminTitle";
  lines.forEach((line,i) => ctx.fillText(line, 50, 388 + step*i, 500));
  ctx.font = "500 26px AdminSans";
  ctx.fillText(visual.caption, 50, 582, 500);
  ctx.fillStyle = "#c4a574";
  ctx.fillRect(50, 632, 500, 2);
  ctx.fillStyle = "#292a24";
  ctx.font = "600 26px AdminSans";
  ctx.fillText("www.ezjobs.company", 50, 694);
}

export default function PostGraphic({ data, id }: { data: Visual; id: string }) {
  const [index, setIndex] = useState(data.label.includes("San Francisco") ? 2 : data.label.includes("New York") ? 1 : 0);
  const [src, setSrc] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const alt = [data.value, data.label, data.caption, data.date].join(" · ");
  useEffect(() => {
    let active=true;
    let url="";
    const current=canvas.current!;
    paint(current, data, artwork[index]).then(() => {
      if (active) current.toBlob(blob => {
        if (!active || !blob) return;
        url=URL.createObjectURL(blob);
        setSrc(url);
      });
    }).catch(() => { if (active) setSrc("error"); });
    return () => { active=false; if (url) URL.revokeObjectURL(url); };
  }, [index, data]);
  return <div className="post-graphic">
    <canvas ref={canvas} width="1200" height="750" role="img" aria-label={alt} />
    <div className="admin-tools">
      {src === "error" ? <span role="alert">Image unavailable</span> : src &&
        <a className="admin-action" download={"ezjobs-"+id+".png"} href={src}>Download PNG</a>}
      <button type="button" disabled={!src} onClick={()=>{ setSrc(""); setIndex((index + 1) % artwork.length); }}>Change artwork</button>
    </div>
  </div>;
}
