// Divide el area en grupos de peso similar, conservando la proporcion de cada costo.
export function treemapTiles(items,x=0,y=0,width=100,height=100){
 if(items.length===1)return [{...items[0],x,y,width,height}];
 const total=items.reduce((sum,item)=>sum+item.fraction,0);
 let split=1,weight=items[0].fraction;
 while(split<items.length-1&&Math.abs(weight+items[split].fraction-total/2)<Math.abs(weight-total/2))weight+=items[split++].fraction;
 const ratio=weight/total;
 return width>=height
  ? [...treemapTiles(items.slice(0,split),x,y,width*ratio,height),...treemapTiles(items.slice(split),x+width*ratio,y,width*(1-ratio),height)]
  : [...treemapTiles(items.slice(0,split),x,y,width,height*ratio),...treemapTiles(items.slice(split),x,y+height*ratio,width,height*(1-ratio))];
}
