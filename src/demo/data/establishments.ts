// Establecimientos FICTICIOS de la demo. Todos llevan «Demo» en el nombre para que nadie los confunda con negocios
// reales de Búzios; los barrios sí son reales. Seguidores = números de ejemplo.

import type { DemoEstablishment, DemoPlanId } from '../types';

type Row = [id: string, name: string, categoryId: string, neighborhood: string, plan: DemoPlanId, followers: number, es: string, pt: string];

const ROWS: Row[] = [
  ['est-mar-azul', 'Pousada Demo Mar Azul', 'posadas', 'Geribá', 'premium', 4820, 'Pousada de 14 suites a pasos de la playa de Geribá.', 'Pousada de 14 suítes a poucos passos da praia de Geribá.'],
  ['est-coqueiros', 'Pousada Demo Coqueiros', 'posadas', 'Ferradura', 'social', 2310, 'Jardín tropical y desayuno casero frente a la Ferradura.', 'Jardim tropical e café caseiro de frente para a Ferradura.'],
  ['est-ventos', 'Pousada Demo Ventos de Manguinhos', 'posadas', 'Manguinhos', 'basico', 860, 'Pousada sencilla y familiar cerca de la playa de Manguinhos.', 'Pousada simples e familiar perto da praia de Manguinhos.'],
  ['est-brisa', 'Hotel Demo Brisa do Porto', 'hoteles', 'Porto da Barra', 'elite', 12450, 'Hotel boutique con piscina infinita sobre la bahía.', 'Hotel boutique com piscina de borda infinita sobre a baía.'],
  ['est-onda', 'Hostel Demo Onda Livre', 'hostels', 'Centro', 'basico', 1540, 'Hostel joven a dos cuadras de la Rua das Pedras.', 'Hostel jovem a duas quadras da Rua das Pedras.'],
  ['est-casa-jf', 'Casa Demo Vista João Fernandes', 'casas-vacacionales', 'João Fernandes', 'social', 980, 'Casas y apartamentos de temporada con vista al mar.', 'Casas e apartamentos de temporada com vista para o mar.'],
  ['est-escuna-sol', 'Escuna Demo Sol', 'paseos-barco', 'Centro', 'elite', 15780, 'Paseos en escuna por 12 playas e islas, salida del muelle del Centro.', 'Passeios de escuna por 12 praias e ilhas, saída do píer do Centro.'],
  ['est-golfinho', 'Escuna Demo Golfinho Azul', 'paseos-barco', 'Centro', 'premium', 7340, 'Paseos clásicos y con almuerzo a bordo.', 'Passeios clássicos e com almoço a bordo.'],
  ['est-lancha', 'Lancha Demo Privé', 'paseos-barco', 'Manguinhos', 'premium', 3920, 'Lanchas privadas con marinero para grupos de hasta 8.', 'Lanchas privativas com marinheiro para grupos de até 8.'],
  ['est-party-boat', 'Party Boat Demo Pôr do Sol', 'fiestas-barco', 'Centro', 'elite', 21300, 'Fiesta en barco al atardecer con DJ y open bar. Solo +18.', 'Festa no barco ao pôr do sol com DJ e open bar. Só +18.'],
  ['est-noite-alta', 'Club Demo Noite Alta', 'discotecas', 'Rua das Pedras', 'elite', 18900, 'Club con pista y camarotes en la Rua das Pedras. Solo +18.', 'Balada com pista e camarotes na Rua das Pedras. Só +18.'],
  ['est-farol', 'Club Demo Farol', 'discotecas', 'Centro', 'social', 6100, 'Bar con música en vivo y pista los fines de semana. Solo +18.', 'Bar com música ao vivo e pista nos fins de semana. Só +18.'],
  ['est-concierge', 'Concierge Demo VIP Búzios', 'servicios-vip', 'Rua das Pedras', 'premium', 2750, 'Mesas VIP, botellas y traslados nocturnos.', 'Mesas VIP, garrafas e transfers noturnos.'],
  ['est-maresia', 'Restaurante Demo Maresia', 'restaurantes', 'Rua das Pedras', 'premium', 9600, 'Mariscos frescos y cocina de autor frente al mar.', 'Frutos do mar frescos e cozinha autoral de frente para o mar.'],
  ['est-quintal', 'Bistrô Demo Quintal', 'restaurantes', 'Manguinhos', 'social', 3480, 'Bistró de patio con brunch y pastas caseras.', 'Bistrô de quintal com brunch e massas caseiras.'],
  ['est-peixe', 'Quiosque Demo Peixe na Brasa', 'restaurantes', 'Geribá', 'basico', 1210, 'Quiosco pie en la arena con pescado a la brasa.', 'Quiosque pé na areia com peixe na brasa.'],
  ['est-dunas', 'Buggy Demo Dunas', 'buggys', 'Rasa', 'premium', 5230, 'Paseos en buggy con conductor por las 20 playas.', 'Passeios de buggy com motorista pelas 20 praias.'],
  ['est-trilhas', 'Excursões Demo Trilhas', 'excursiones', 'Centro', 'social', 2890, 'Senderos, miradores y excursiones a la Región de los Lagos.', 'Trilhas, mirantes e excursões pela Região dos Lagos.'],
  ['est-coral', 'Mergulho Demo Coral', 'buceo', 'Armação', 'premium', 4410, 'Bautismo y buceo acreditado con instructores bilingües.', 'Batismo e mergulho credenciado com instrutores bilíngues.'],
  ['est-surf', 'Escola Demo Surf Geribá', 'deportes', 'Geribá', 'social', 3650, 'Clases de surf para todas las edades en Geribá.', 'Aulas de surf para todas as idades em Geribá.'],
  ['est-kite', 'Kite Demo Vento Rasa', 'deportes', 'Rasa', 'basico', 1980, 'Kitesurf y stand up paddle en la laguna de la Rasa.', 'Kitesurf e stand up paddle na lagoa da Rasa.'],
  ['est-rota', 'Transfer Demo Rota dos Lagos', 'traslados', 'Centro', 'premium', 2140, 'Traslados privados y compartidos a Río y Cabo Frío.', 'Transfers privativos e compartilhados para o Rio e Cabo Frio.'],
  ['est-biquini', 'Loja Demo Biquíni Sol', 'moda-playa', 'Rua das Pedras', 'premium', 8730, 'Bikinis y salidas de playa de diseño local.', 'Biquínis e saídas de praia de design local.'],
  ['est-linho', 'Loja Demo Linho & Areia', 'ropa', 'Centro', 'social', 4020, 'Ropa de lino para el verano.', 'Roupas de linho para o verão.'],
  ['est-prancha', 'Surf Shop Demo Prancha', 'surf-sup', 'Geribá', 'social', 2560, 'Tablas, lycras y accesorios de surf y SUP.', 'Pranchas, lycras e acessórios de surf e SUP.'],
  ['est-atelie', 'Ateliê Demo Artesanato', 'souvenirs', 'Armação', 'basico', 1330, 'Artesanía y recuerdos hechos en Búzios.', 'Artesanato e lembranças feitos em Búzios.'],
  ['est-brilho', 'Joalheria Demo Brilho do Mar', 'joyeria-lentes', 'Rua das Pedras', 'premium', 3870, 'Joyas de plata y lentes con protección UV400.', 'Joias de prata e óculos com proteção UV400.'],
];

export const DEMO_ESTABLISHMENTS: DemoEstablishment[] = ROWS.map(
  ([id, name, categoryId, neighborhood, plan, followers, es, pt]) => ({
    id,
    name,
    categoryId,
    neighborhood,
    description: { es, pt },
    languages: plan === 'basico' ? ['pt'] : ['pt', 'es', 'en'],
    plan,
    verified: plan !== 'basico',
    followers,
  }),
);

/** Barrios reales de Búzios aceptados en el alta demostrativa. */
export const DEMO_NEIGHBORHOODS = [
  'Geribá',
  'Centro',
  'Rua das Pedras',
  'Manguinhos',
  'Rasa',
  'Porto da Barra',
  'Ferradura',
  'João Fernandes',
  'Armação',
  'Ossos',
  'Tartaruga',
  'Baía Formosa',
];
