// A constellation of nine dots. The gold diagonal points to a new opening.
export function mark({ rounded = true } = {}) {
  const dots = [15,32,49].flatMap((y,row) => [15,32,49].map((x,col)=>{
    const active = row+col===2;
    const r = active ? [7,6,5][row] : 4.6;
    return `  <circle cx="${x}" cy="${y}" r="${r}" fill="${active?"#dfb973":"#f8f0df"}"/>`;
  }));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="EzJobs">
  <rect width="64" height="64" rx="${rounded ? 15 : 0}" fill="#211f1b"/>
${dots.join("\n")}
</svg>\n`;
}
