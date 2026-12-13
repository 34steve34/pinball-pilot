// Positive angles turn clockwise when the table is viewed from above. Unwrap
// each actual deflection, rather than choosing a new shortcut from the lagging
// camera: otherwise a second bounce can make the view turn the wrong way.
export function advanceHeading(previous,vx,vy){
  if(Math.hypot(vx,vy)<1e-8)return previous;
  const target=Math.atan2(vx,vy);
  let turn=Math.atan2(Math.sin(target-previous),Math.cos(target-previous));
  if(Math.abs(Math.abs(turn)-Math.PI)<1e-9)turn=Math.PI;
  return previous+turn;
}
