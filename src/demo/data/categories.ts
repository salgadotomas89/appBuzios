// Categorías de la demo: las del CEO y las de Flow Shopping. «Ofertas exclusivas» NO es categoría: es la colección
// virtual «Ofertas Flow» (CatalogFilter.onlyFlowOffers), para que una oferta no salga de su categoría real
// (docs/estrategia/marketplace-integral.md, tabla de categorías).

import type { DemoCategory, Localized } from '../types';

const l = (es: string, pt: string): Localized => ({ es, pt });

const LODGING_FILTERS = [l('Desayuno incluido', 'Café da manhã incluso'), l('Vista al mar', 'Vista para o mar'), l('Piscina', 'Piscina'), l('Acepta mascotas', 'Aceita pets')];
const BOAT_FILTERS = [l('Salida por la mañana', 'Saída de manhã'), l('Bebidas incluidas', 'Bebidas inclusas'), l('Paradas para nadar', 'Paradas para mergulho')];
const NIGHT_FILTERS = [l('+18', '+18'), l('Lista VIP', 'Lista VIP'), l('Open bar', 'Open bar')];
const SHOP_FILTERS = [l('Retiro en tienda', 'Retirada na loja'), l('Talla', 'Tamanho'), l('Color', 'Cor')];
const ACTIVITY_FILTERS = [l('Para principiantes', 'Para iniciantes'), l('Equipo incluido', 'Equipamento incluso'), l('Con guía bilingüe', 'Com guia bilíngue')];

export const DEMO_CATEGORIES: DemoCategory[] = [
  { id: 'posadas', root: 'hospedaje', label: l('Posadas', 'Pousadas'), icon: 'bed', order: 1, filters: LODGING_FILTERS },
  { id: 'hoteles', root: 'hospedaje', label: l('Hoteles', 'Hotéis'), icon: 'bed', order: 2, filters: LODGING_FILTERS },
  { id: 'hostels', root: 'hospedaje', label: l('Hostels', 'Hostels'), icon: 'bed', order: 3, filters: [l('Habitación compartida', 'Quarto compartilhado'), l('Cocina común', 'Cozinha compartilhada')] },
  { id: 'casas-vacacionales', root: 'hospedaje', label: l('Casas y departamentos vacacionales', 'Casas e apartamentos de temporada'), icon: 'home', order: 4, filters: [l('Cocina equipada', 'Cozinha equipada'), l('Estacionamiento', 'Estacionamento'), l('Capacidad 6+', 'Capacidade 6+')] },
  { id: 'paseos-barco', root: 'barcos', label: l('Paseos en barco', 'Passeios de barco'), icon: 'boat', order: 5, filters: BOAT_FILTERS },
  { id: 'fiestas-barco', root: 'barcos', label: l('Fiestas en barco', 'Festas no barco'), icon: 'music', order: 6, filters: [l('+18', '+18'), l('DJ a bordo', 'DJ a bordo'), l('Open bar', 'Open bar')] },
  { id: 'discotecas', root: 'noche', label: l('Discotecas', 'Baladas'), icon: 'music', order: 7, filters: NIGHT_FILTERS },
  { id: 'servicios-vip', root: 'noche', label: l('Servicios VIP', 'Serviços VIP'), icon: 'star', order: 8, filters: [l('Camarote', 'Camarote'), l('Botella incluida', 'Garrafa inclusa'), l('Traslado incluido', 'Transfer incluso')] },
  { id: 'restaurantes', root: 'gastronomia', label: l('Restaurantes', 'Restaurantes'), icon: 'food', order: 9, filters: [l('Frente al mar', 'Pé na areia'), l('Mariscos', 'Frutos do mar'), l('Opción vegana', 'Opção vegana')] },
  { id: 'buggys', root: 'experiencias', label: l('Buggys', 'Buggys'), icon: 'buggy', order: 10, filters: [l('Con conductor', 'Com motorista'), l('Hasta 4 personas', 'Até 4 pessoas')] },
  { id: 'excursiones', root: 'experiencias', label: l('Excursiones', 'Excursões'), icon: 'compass', order: 11, filters: [l('Medio día', 'Meio período'), l('Día completo', 'Dia inteiro'), l('Con guía bilingüe', 'Com guia bilíngue')] },
  { id: 'buceo', root: 'actividades', label: l('Buceo', 'Mergulho'), icon: 'wave', order: 12, filters: [l('Bautismo', 'Batismo'), l('Con certificación', 'Credenciado'), l('Equipo incluido', 'Equipamento incluso')] },
  { id: 'deportes', root: 'actividades', label: l('Actividades deportivas', 'Atividades esportivas'), icon: 'wave', order: 13, filters: ACTIVITY_FILTERS },
  { id: 'traslados', root: 'traslados', label: l('Traslados', 'Transfers'), icon: 'car', order: 14, filters: [l('Aeropuerto GIG', 'Aeroporto GIG'), l('Aeropuerto Cabo Frío', 'Aeroporto Cabo Frio'), l('Privado', 'Privativo')] },
  // Flow Shopping (Click & Collect)
  { id: 'moda-playa', root: 'tiendas', label: l('Moda de playa', 'Moda praia'), icon: 'bag', order: 20, filters: SHOP_FILTERS },
  { id: 'ropa', root: 'tiendas', label: l('Ropa', 'Roupas'), icon: 'bag', order: 21, filters: SHOP_FILTERS },
  { id: 'surf-sup', root: 'tiendas', label: l('Surf y SUP', 'Surf e SUP'), icon: 'wave', order: 22, filters: [l('Venta', 'Venda'), l('Alquiler', 'Aluguel'), l('Retiro en tienda', 'Retirada na loja')] },
  { id: 'souvenirs', root: 'tiendas', label: l('Souvenirs y artesanía', 'Souvenirs e artesanato'), icon: 'gift', order: 23, filters: [l('Hecho en Búzios', 'Feito em Búzios'), l('Para regalo', 'Para presente')] },
  { id: 'joyeria-lentes', root: 'tiendas', label: l('Joyería y lentes', 'Joias e óculos'), icon: 'star', order: 24, filters: [l('Plata', 'Prata'), l('Protección UV400', 'Proteção UV400')] },
];
