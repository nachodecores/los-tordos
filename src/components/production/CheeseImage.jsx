import Image from 'next/image';
const images={
 provolone:'/images/Provolone Cheese Log-1.png',
 parmesan:'/images/Golden Parmesan Cheese Wheel-2.png',
};
export default function CheeseImage({product}){
 return <div className={`dairy-cheese-image dairy-cheese-image-${product}`}><Image src={images[product]} alt="" fill sizes="(max-width: 550px) 48vw, (max-width: 1000px) 42vw, 340px"/></div>;
}