import heroAdjustments from './hero-adjustments.json';
import {cleanAdjustments} from './hero-photo.mjs';
// Configuracion exclusiva de la web publica. No consulta ni modifica el sistema privado.
export const publicSite = {
  product: {
    name: "El Provo LT",
    conservation: null,
    presentations: [
      {id:'whole',name:'Horma',weight:'3,6 kg aprox.',description:'El que corta, reparte. Y se guarda la mejor parte.',image:'/images/horma-entera-producto-v1.png',alt:'Imagen ilustrativa de una horma entera de provolone'},
      {id:'medium',name:'Pedazo',weight:'500 g',description:'Parece inocente. Hasta que toca la plancha.',image:'/images/pedazo-500g-producto-v1.png',alt:'Imagen ilustrativa de un pedazo de provolone Los Tordos de 500 g envasado al vacío'},
      {id:'small',name:'Fetas',weight:'300 g',description:'El primero se comparte. El último se negocia.',image:'/images/fetas-300g-producto-v2.png',alt:'Imagen ilustrativa de un paquete Los Tordos con dos fetas de provolone de 150 g cada una'},
      {id:'large',name:'Pedazo',weight:'1 kg',description:'Para cortar a tu manera. Y repetir.',image:'/images/pedazo-1kg-producto-v2.png',alt:'Imagen ilustrativa de un pedazo de provolone Los Tordos de 1 kg envasado al vacío con etiqueta rectangular lateral'},
    ],
  },
  founders: {
    image:'/images/socios-dos-tordos-v1.png',
    people:[
      {id:'ignacio',name:'Ignacio de Cores',x:33,y:57},
      {id:'jorge',name:'Jorge Bonino',x:67,y:57},
    ],
  },
  // Completar solamente con el numero empresarial confirmado, con codigo de pais.
  whatsappNumber: null,
  whatsappMessage: "Hola, quiero comprar El Provo LT.",
  // Recurso original del centro de marca de Meta, sin modificaciones.
  whatsappLogo: "/logos/whatsapp-official.svg",
};
export const sections = [
  { id: "inicio", label: "Inicio", number: "01" },
  { id: "inspirate", label: "Inspirate", number: "02" },
  { id: "el-provo-lt", label: "El Provo LT", number: "03" },
  { id: "nosotros", label: "Nosotros", number: "04" },
  { id: "compra", label: "Los Tordos", number: "05" },
];
// Inicio: tomas reales del provo, con encuadres y exposicion por foto.
const originalHeroPhotos = [
  { id: "provo-plancha", image: "/images/image1.jpg", alt: "Provolone dorado con queso fundido sobre una tabla oscura", position: "50% 56%", mobilePosition: "53% 53%", brightness: 0.83 },
  { id: "provo-oregano", image: "/images/provo/plancha-oregano.jpg", alt: "Provolone a la plancha con orégano y queso fundido", position: "50% 53%", mobilePosition: "58% 50%", brightness: 0.78 },
  { id: "provo-tabla", image: "/images/provo/plancha-tabla.jpg", alt: "Provolone dorado sobre una tabla con pan, tomates y especias", position: "50% 68%", mobilePosition: "65% 60%", brightness: 0.72 },
  { id: "provo-entero", image: "/images/provo/plancha-detalle.jpg", alt: "Provolone a la plancha en primer plano sobre una tabla de madera", position: "50% 80%", mobilePosition: "62% 64%", brightness: 0.75 },
  { id: "provo-vertical", image: "/images/provo/plancha-vertical.jpg", alt: "Provolone a la plancha con queso fundido al levantarlo con una espatula", position: "50% 52%", mobilePosition: "50% 50%", brightness: 0.83 },
];
const savedHeroAdjustments = cleanAdjustments(heroAdjustments, originalHeroPhotos);
const adjustedProvoPhotos = originalHeroPhotos.map(photo => ({...photo,...savedHeroAdjustments[photo.id]}));
export const heroPhotos = adjustedProvoPhotos.slice(0,1);
export const heroSlideshow = { intervalMs: 5200, crossfadeMs: 1000 };
const inspirationProvoPhotos=adjustedProvoPhotos.slice(1).map(photo=>({...photo,label:'Provo a la plancha',heroTreatment:true}));
export const inspirations = [
  { id: "hamburguesas", label: "Hamburguesas", image: "/images/image3.jpg", alt: "Hamburguesa con queso fundido y brasas al fondo", position: "58% 50%", mobilePosition: "72% 50%" },
  inspirationProvoPhotos[0],
  { id: "pastas", label: "Pastas", image: null },
  { id: "scones", label: "Scones", image: "/images/image9.jpg", alt: "Scones de queso junto a un mate sobre una mesa de madera", position: "66% 50%" },
  { id: "rellenos", label: "Rellenos", image: "/images/image8.jpg", alt: "Porcion de tarta con su relleno de queso a la vista", position: "52% 50%" },
  inspirationProvoPhotos[1],
  { id: "ensaladas", label: "Ensaladas", image: "/images/image2.jpg", alt: "Ensalada de hojas y tomates con trozos de queso", position: "55% 50%" },
  { id: "picadas", label: "Picadas", image: "/images/image7.jpg", alt: "Tabla de queso con fiambres, pan y aceitunas", position: "50% 50%" },
  inspirationProvoPhotos[2],
  { id: "pizza", label: "Pizza", image: "/images/image5.jpg", alt: "Pizza con queso fundido sobre una tabla de madera", position: "52% 55%" },
  { id: "martin-fierro", label: "Martín Fierro", image: "/images/image6.jpg", alt: "Postre Martín Fierro con queso y dulce de membrillo", position: "55% 50%" },
  inspirationProvoPhotos[3],
  { id: "tostada", label: "Tostada", image: "/images/image4.jpg", alt: "Tostada con queso junto a una taza de café", position: "65% 50%", mobilePosition: "70% 50%" },
];
export function whatsappHref(number, message = publicSite.whatsappMessage) {
  if (typeof number !== "string") return null;
  const normalized = number.replace(/[\s()+-]/g, "");
  if (!/^[1-9][0-9]{7,14}$/.test(normalized)) return null;
  return "https://wa.me/" + normalized + "?text=" + encodeURIComponent(message);
}
