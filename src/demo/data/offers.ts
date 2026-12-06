// Ofertas FICTICIAS de la demo, con precios plausibles de temporada alta en Búzios. Cupos por fecha para los
// próximos 30 días (desde «hoy» en hora de Búzios, calculado al construir) y stock por variante para productos.
// Precio de referencia acreditado SOLO en algunas promociones: sin él la interfaz no muestra tachado ni ahorro.

import type { DemoOffer, DemoPriceMode, DemoPromotion, DemoPromotionKind, DemoVariant, Localized } from '../types';
import type { IconName } from '../../components/Icon';
import { addDays, windowDates } from './dates';
import { createRandom, seedFrom } from './random';

const l = (es: string, pt: string): Localized => ({ es, pt });

type PromoSpec = {
  kind: DemoPromotionKind;
  bps?: number;
  cents?: number;
  /** Desplazamiento en días desde hoy (inclusive). */
  from?: number;
  to?: number;
  remaining?: number;
  minDaysAhead?: number;
};

type OfferSpec = {
  id: string;
  est: string;
  cat: string;
  title: [es: string, pt: string];
  desc: [es: string, pt: string];
  mode: DemoPriceMode;
  price: number;
  /** true = la referencia acreditada es el precio habitual (historial de 30 días sin promoción). */
  ref?: boolean;
  promo?: PromoSpec;
  /** Cupo diario (servicios). */
  cap?: number;
  /** Días (desde hoy) agotados para mostrar el estado. */
  soldOut?: number[];
  variants?: [id: string, es: string, pt: string, stock: number][];
  tone: string;
  icon: IconName;
  minAge?: number;
  tags?: [es: string, pt: string][];
  rating?: [average: number, count: number];
};

const PROMO_LABELS: Record<DemoPromotionKind, (p: PromoSpec) => Localized> = {
  percent: p => l(`${(p.bps ?? 0) / 100} % de descuento`, `${(p.bps ?? 0) / 100}% de desconto`),
  fixed: p => l(`R$ ${(p.cents ?? 0) / 100} menos por unidad`, `R$ ${(p.cents ?? 0) / 100} a menos por unidade`),
  two_for_one: () => l('2×1: paga uno y lleva dos', '2×1: pague um e leve dois'),
  early_booking: p =>
    l(
      `Reserva anticipada: ${(p.bps ?? 0) / 100} % con ${p.minDaysAhead ?? 14} días de antelación`,
      `Reserva antecipada: ${(p.bps ?? 0) / 100}% com ${p.minDaysAhead ?? 14} dias de antecedência`,
    ),
  last_minute: p => l(`Flow Agora: ${(p.bps ?? 0) / 100} % hoy y mañana`, `Flow Agora: ${(p.bps ?? 0) / 100}% hoje e amanhã`),
  season: p => l(`Temporada de verano: ${(p.bps ?? 0) / 100} %`, `Temporada de verão: ${(p.bps ?? 0) / 100}%`),
};

const PICKUP = l('Retira en la tienda con tu código QR, sin envío.', 'Retire na loja com seu QR code, sem frete.');

const OFFERS: OfferSpec[] = [
  // Hospedaje (por noche)
  { id: 'off-mar-azul-standard', est: 'est-mar-azul', cat: 'posadas', title: ['Suite Standard con desayuno', 'Suíte Standard com café da manhã'], desc: ['Cama queen, aire acondicionado y desayuno incluido.', 'Cama queen, ar-condicionado e café da manhã incluso.'], mode: 'night', price: 52000, ref: true, promo: { kind: 'percent', bps: 1500 }, cap: 4, soldOut: [5, 6], tone: '#0E7490', icon: 'bed', tags: [['Desayuno incluido', 'Café incluso']], rating: [4.8, 212] },
  { id: 'off-mar-azul-master', est: 'est-mar-azul', cat: 'posadas', title: ['Suite Master vista al mar', 'Suíte Master vista mar'], desc: ['Balcón con hamaca y vista a Geribá.', 'Varanda com rede e vista para Geribá.'], mode: 'night', price: 89000, promo: { kind: 'early_booking', bps: 1000, minDaysAhead: 14 }, cap: 2, tone: '#155E75', icon: 'bed', tags: [['Vista al mar', 'Vista para o mar']], rating: [4.9, 87] },
  { id: 'off-coqueiros-duplo', est: 'est-coqueiros', cat: 'posadas', title: ['Habitación doble jardín', 'Quarto duplo jardim'], desc: ['A 3 minutos a pie de la playa de la Ferradura.', 'A 3 minutos a pé da praia da Ferradura.'], mode: 'night', price: 38000, ref: true, promo: { kind: 'fixed', cents: 5000 }, cap: 5, tone: '#15803D', icon: 'bed', rating: [4.6, 154] },
  { id: 'off-coqueiros-chale', est: 'est-coqueiros', cat: 'posadas', title: ['Chalé familiar (4 personas)', 'Chalé família (4 pessoas)'], desc: ['Dos ambientes, cocina pequeña y deck privado.', 'Dois ambientes, copa e deck privativo.'], mode: 'night', price: 65000, cap: 2, tone: '#166534', icon: 'home', rating: [4.7, 61] },
  { id: 'off-ventos-standard', est: 'est-ventos', cat: 'posadas', title: ['Habitación standard', 'Quarto standard'], desc: ['Habitación simple y limpia, ideal para parejas.', 'Quarto simples e limpo, ideal para casais.'], mode: 'night', price: 35000, ref: true, promo: { kind: 'last_minute', bps: 2000, from: 0, to: 1, remaining: 2 }, cap: 3, tone: '#0369A1', icon: 'bed', rating: [4.4, 39] },
  { id: 'off-brisa-deluxe', est: 'est-brisa', cat: 'hoteles', title: ['Habitación Deluxe vista bahía', 'Quarto Deluxe vista baía'], desc: ['Piscina infinita, spa y desayuno buffet.', 'Piscina de borda infinita, spa e café buffet.'], mode: 'night', price: 98000, ref: true, promo: { kind: 'season', bps: 1200, from: 7, to: 20 }, cap: 6, tone: '#1E3A8A', icon: 'bed', tags: [['Piscina', 'Piscina'], ['Spa', 'Spa']], rating: [4.9, 340] },
  { id: 'off-brisa-presidencial', est: 'est-brisa', cat: 'hoteles', title: ['Suite Presidencial', 'Suíte Presidencial'], desc: ['Terraza privada con jacuzzi sobre la bahía.', 'Terraço privativo com jacuzzi sobre a baía.'], mode: 'night', price: 120000, cap: 1, tone: '#172554', icon: 'star', rating: [5, 22] },
  { id: 'off-brisa-dayuse', est: 'est-brisa', cat: 'hoteles', title: ['Day use con piscina y almuerzo', 'Day use com piscina e almoço'], desc: ['De 10 a 18 h, toalla y almuerzo incluidos.', 'Das 10h às 18h, toalha e almoço inclusos.'], mode: 'person', price: 25000, cap: 20, tone: '#1D4ED8', icon: 'wave', rating: [4.7, 58] },
  { id: 'off-onda-cama', est: 'est-onda', cat: 'hostels', title: ['Cama en habitación compartida', 'Cama em quarto compartilhado'], desc: ['Habitación de 6 con locker y desayuno.', 'Quarto de 6 com armário e café da manhã.'], mode: 'night', price: 9000, cap: 12, tone: '#7C3AED', icon: 'bed', tags: [['Económico', 'Econômico']], rating: [4.5, 410] },
  { id: 'off-onda-privada', est: 'est-onda', cat: 'hostels', title: ['Suite privada', 'Suíte privativa'], desc: ['Habitación privada con baño, a 2 cuadras de la Rua das Pedras.', 'Quarto privativo com banheiro, a 2 quadras da Rua das Pedras.'], mode: 'night', price: 14000, cap: 3, tone: '#6D28D9', icon: 'bed', rating: [4.6, 133] },
  { id: 'off-casa-jf-3q', est: 'est-casa-jf', cat: 'casas-vacacionales', title: ['Casa de 3 cuartos con piscina', 'Casa de 3 quartos com piscina'], desc: ['Hasta 8 personas, a 400 m de João Fernandes.', 'Até 8 pessoas, a 400 m de João Fernandes.'], mode: 'night', price: 115000, promo: { kind: 'percent', bps: 1000 }, cap: 1, soldOut: [3, 4], tone: '#B45309', icon: 'home', rating: [4.8, 45] },
  { id: 'off-casa-jf-studio', est: 'est-casa-jf', cat: 'casas-vacacionales', title: ['Apartamento estudio', 'Apartamento studio'], desc: ['Estudio equipado para 2 con balcón.', 'Studio equipado para 2 com varanda.'], mode: 'night', price: 45000, cap: 2, tone: '#92400E', icon: 'home', rating: [4.5, 70] },

  // Barcos
  { id: 'off-escuna-sol-12', est: 'est-escuna-sol', cat: 'paseos-barco', title: ['Paseo en escuna: 12 playas', 'Passeio de escuna: 12 praias'], desc: ['2 h 30 con 3 paradas para nadar y frutas a bordo.', '2h30 com 3 paradas para mergulho e frutas a bordo.'], mode: 'person', price: 9000, ref: true, promo: { kind: 'two_for_one' }, cap: 40, tone: '#0284C7', icon: 'boat', tags: [['Paradas para nadar', 'Paradas para mergulho']], rating: [4.7, 1280] },
  { id: 'off-escuna-sol-sunset', est: 'est-escuna-sol', cat: 'paseos-barco', title: ['Escuna al atardecer', 'Escuna ao pôr do sol'], desc: ['Salida a las 16:30 con caipirinha de bienvenida.', 'Saída às 16h30 com caipirinha de boas-vindas.'], mode: 'person', price: 13000, cap: 30, soldOut: [2], tone: '#EA580C', icon: 'boat', rating: [4.8, 640] },
  { id: 'off-escuna-sol-snorkel', est: 'est-escuna-sol', cat: 'paseos-barco', title: ['Escuna + snorkel', 'Escuna + snorkel'], desc: ['Paseo con equipo de snorkel en Azeda y João Fernandes.', 'Passeio com equipamento de snorkel na Azeda e em João Fernandes.'], mode: 'person', price: 11000, promo: { kind: 'early_booking', bps: 1500, minDaysAhead: 7 }, cap: 25, tone: '#0369A1', icon: 'wave', rating: [4.6, 210] },
  { id: 'off-golfinho-classico', est: 'est-golfinho', cat: 'paseos-barco', title: ['Paseo clásico en escuna', 'Passeio clássico de escuna'], desc: ['Recorrido por las islas con guía bilingüe.', 'Roteiro pelas ilhas com guia bilíngue.'], mode: 'person', price: 8000, promo: { kind: 'percent', bps: 1000 }, cap: 45, tone: '#0EA5E9', icon: 'boat', rating: [4.5, 860] },
  { id: 'off-golfinho-almoco', est: 'est-golfinho', cat: 'paseos-barco', title: ['Paseo con almuerzo a bordo', 'Passeio com almoço a bordo'], desc: ['Moqueca y bebidas no alcohólicas incluidas.', 'Moqueca e bebidas não alcoólicas inclusas.'], mode: 'person', price: 15000, cap: 30, tone: '#0891B2', icon: 'food', rating: [4.6, 320] },
  { id: 'off-lancha-privada', est: 'est-lancha', cat: 'paseos-barco', title: ['Lancha privada 4 h (hasta 8)', 'Lancha privativa 4h (até 8)'], desc: ['Con marinero, hielo y ruta a elección.', 'Com marinheiro, gelo e roteiro à escolha.'], mode: 'group', price: 180000, ref: true, promo: { kind: 'fixed', cents: 20000 }, cap: 2, tone: '#1E40AF', icon: 'boat', rating: [4.9, 74] },
  { id: 'off-party-openbar', est: 'est-party-boat', cat: 'fiestas-barco', title: ['Fiesta en barco open bar', 'Festa no barco open bar'], desc: ['3 h con DJ, open bar y atardecer. Solo +18.', '3h com DJ, open bar e pôr do sol. Só +18.'], mode: 'person', price: 22000, ref: true, promo: { kind: 'last_minute', bps: 2500, from: 0, to: 1, remaining: 6 }, cap: 60, tone: '#DB2777', icon: 'music', minAge: 18, tags: [['DJ a bordo', 'DJ a bordo']], rating: [4.7, 905] },
  { id: 'off-party-camarote', est: 'est-party-boat', cat: 'fiestas-barco', title: ['Camarote VIP en la fiesta en barco', 'Camarote VIP na festa no barco'], desc: ['Área reservada con espumante. Solo +18.', 'Área reservada com espumante. Só +18.'], mode: 'person', price: 45000, cap: 10, tone: '#9D174D', icon: 'star', minAge: 18, rating: [4.8, 110] },

  // Noche
  { id: 'off-noite-pista', est: 'est-noite-alta', cat: 'discotecas', title: ['Entrada a la pista', 'Entrada pista'], desc: ['Acceso de 23 h a 5 h. Documento obligatorio. Solo +18.', 'Acesso das 23h às 5h. Documento obrigatório. Só +18.'], mode: 'ticket', price: 12000, promo: { kind: 'early_booking', bps: 2000, minDaysAhead: 7 }, cap: 300, tone: '#4C1D95', icon: 'ticket', minAge: 18, rating: [4.4, 1500] },
  { id: 'off-noite-camarote', est: 'est-noite-alta', cat: 'discotecas', title: ['Camarote para 4', 'Camarote para 4'], desc: ['Camarote con consumo mínimo incluido. Solo +18.', 'Camarote com consumação mínima inclusa. Só +18.'], mode: 'group', price: 160000, cap: 6, tone: '#581C87', icon: 'star', minAge: 18, rating: [4.6, 95] },
  { id: 'off-farol-entrada', est: 'est-farol', cat: 'discotecas', title: ['Entrada con música en vivo', 'Entrada com música ao vivo'], desc: ['Banda en vivo desde las 22 h. Solo +18.', 'Banda ao vivo a partir das 22h. Só +18.'], mode: 'ticket', price: 8000, promo: { kind: 'two_for_one' }, cap: 150, tone: '#7E22CE', icon: 'music', minAge: 18, rating: [4.3, 420] },
  { id: 'off-vip-mesa', est: 'est-concierge', cat: 'servicios-vip', title: ['Mesa VIP con botella', 'Mesa VIP com garrafa'], desc: ['Mesa reservada para 6 con botella premium. Solo +18.', 'Mesa reservada para 6 com garrafa premium. Só +18.'], mode: 'group', price: 250000, cap: 3, tone: '#713F12', icon: 'star', minAge: 18, rating: [4.7, 41] },
  { id: 'off-vip-traslado', est: 'est-concierge', cat: 'servicios-vip', title: ['Traslado VIP nocturno', 'Transfer VIP noturno'], desc: ['Ida y vuelta pousada–club en SUV con chofer. Solo +18.', 'Ida e volta pousada–balada em SUV com motorista. Só +18.'], mode: 'group', price: 60000, cap: 4, tone: '#422006', icon: 'car', minAge: 18, rating: [4.8, 36] },

  // Gastronomía (experiencias prepagadas)
  { id: 'off-maresia-degustacao', est: 'est-maresia', cat: 'restaurantes', title: ['Menú degustación de mariscos', 'Menu degustação de frutos do mar'], desc: ['7 tiempos con vista al mar (bebidas aparte).', '7 tempos com vista para o mar (bebidas à parte).'], mode: 'person', price: 28000, ref: true, promo: { kind: 'percent', bps: 1500 }, cap: 24, tone: '#B91C1C', icon: 'food', tags: [['Mariscos', 'Frutos do mar']], rating: [4.8, 530] },
  { id: 'off-maresia-casal', est: 'est-maresia', cat: 'restaurantes', title: ['Cena para dos pie en la arena', 'Jantar a dois pé na areia'], desc: ['Mesa en la arena, entrada, principal y postre.', 'Mesa na areia, entrada, principal e sobremesa.'], mode: 'group', price: 42000, cap: 6, tone: '#991B1B', icon: 'heart', rating: [4.9, 120] },
  { id: 'off-quintal-brunch', est: 'est-quintal', cat: 'restaurantes', title: ['Brunch completo', 'Brunch completo'], desc: ['Panes de masa madre, frutas, huevos y café.', 'Pães de fermentação natural, frutas, ovos e café.'], mode: 'person', price: 9500, cap: 30, tone: '#CA8A04', icon: 'food', rating: [4.6, 280] },
  { id: 'off-quintal-massas', est: 'est-quintal', cat: 'restaurantes', title: ['Noche de pastas caseras', 'Noite de massas caseiras'], desc: ['Tres pastas a elección y postre.', 'Três massas à escolha e sobremesa.'], mode: 'person', price: 12000, promo: { kind: 'fixed', cents: 2000 }, cap: 30, tone: '#A16207', icon: 'food', rating: [4.5, 150] },
  { id: 'off-quintal-caipi', est: 'est-quintal', cat: 'restaurantes', title: ['Taller de caipirinha y picadas', 'Oficina de caipirinha e petiscos'], desc: ['Aprende tres recetas con picadas. Solo +18.', 'Aprenda três receitas com petiscos. Só +18.'], mode: 'person', price: 7500, cap: 16, tone: '#65A30D', icon: 'gift', minAge: 18, rating: [4.7, 64] },
  { id: 'off-peixe-dois', est: 'est-peixe', cat: 'restaurantes', title: ['Pescado a la brasa para dos', 'Peixe na brasa para dois'], desc: ['Pescado del día con arroz, farofa y ensalada.', 'Peixe do dia com arroz, farofa e salada.'], mode: 'group', price: 16000, promo: { kind: 'last_minute', bps: 1500, from: 0, to: 1, remaining: 4 }, cap: 12, tone: '#C2410C', icon: 'food', rating: [4.4, 230] },

  // Experiencias
  { id: 'off-dunas-3h', est: 'est-dunas', cat: 'buggys', title: ['Buggy 3 h por las playas (hasta 4)', 'Buggy 3h pelas praias (até 4)'], desc: ['Con conductor, 10 playas y miradores.', 'Com motorista, 10 praias e mirantes.'], mode: 'group', price: 45000, ref: true, promo: { kind: 'early_booking', bps: 1000, minDaysAhead: 10 }, cap: 8, tone: '#D97706', icon: 'buggy', rating: [4.8, 760] },
  { id: 'off-dunas-dia', est: 'est-dunas', cat: 'buggys', title: ['Buggy día completo', 'Buggy dia inteiro'], desc: ['8 h con conductor y ruta a elección.', '8h com motorista e roteiro à escolha.'], mode: 'group', price: 80000, cap: 4, tone: '#B45309', icon: 'buggy', rating: [4.7, 190] },
  { id: 'off-dunas-sunset', est: 'est-dunas', cat: 'buggys', title: ['Buggy al atardecer en la Rasa', 'Buggy pôr do sol na Rasa'], desc: ['2 h hasta el mirador de la Rasa.', '2h até o mirante da Rasa.'], mode: 'group', price: 52000, ref: true, promo: { kind: 'last_minute', bps: 1500, from: 0, to: 1, remaining: 2 }, cap: 4, tone: '#F59E0B', icon: 'buggy', rating: [4.9, 88] },
  { id: 'off-trilhas-mirantes', est: 'est-trilhas', cat: 'excursiones', title: ['Sendero de miradores', 'Trilha dos mirantes'], desc: ['3 h, nivel fácil, con guía.', '3h, nível fácil, com guia.'], mode: 'person', price: 7000, cap: 20, tone: '#16A34A', icon: 'compass', rating: [4.6, 300] },
  { id: 'off-trilhas-arraial', est: 'est-trilhas', cat: 'excursiones', title: ['Excursión de un día a Arraial do Cabo', 'Bate-volta Arraial do Cabo'], desc: ['Traslado, paseo en barco y almuerzo libre.', 'Transfer, passeio de barco e almoço livre.'], mode: 'person', price: 18000, promo: { kind: 'season', bps: 1000, from: 0, to: 29 }, cap: 30, tone: '#059669', icon: 'compass', rating: [4.5, 410] },
  { id: 'off-coral-batismo', est: 'est-coral', cat: 'buceo', title: ['Bautismo de buceo', 'Batismo de mergulho'], desc: ['Sin experiencia previa, instructor exclusivo.', 'Sem experiência prévia, instrutor exclusivo.'], mode: 'person', price: 35000, ref: true, promo: { kind: 'percent', bps: 1000 }, cap: 8, tone: '#0F766E', icon: 'wave', rating: [4.9, 260] },
  { id: 'off-coral-credenciado', est: 'est-coral', cat: 'buceo', title: ['Buceo acreditado (2 tanques)', 'Mergulho credenciado (2 cilindros)'], desc: ['Para buzos certificados, equipo incluido.', 'Para mergulhadores credenciados, equipamento incluso.'], mode: 'person', price: 42000, cap: 8, tone: '#115E59', icon: 'wave', rating: [4.8, 95] },
  { id: 'off-coral-snorkel', est: 'est-coral', cat: 'buceo', title: ['Snorkel guiado', 'Snorkel guiado'], desc: ['1 h 30 en la playa de João Fernandes.', '1h30 na praia de João Fernandes.'], mode: 'person', price: 15000, cap: 12, tone: '#14B8A6', icon: 'wave', rating: [4.6, 140] },
  { id: 'off-surf-aula', est: 'est-surf', cat: 'deportes', title: ['Clase de surf 2 h', 'Aula de surf 2h'], desc: ['Tabla, lycra y fotos incluidas.', 'Prancha, lycra e fotos inclusas.'], mode: 'person', price: 18000, ref: true, promo: { kind: 'two_for_one' }, cap: 10, tone: '#0EA5E9', icon: 'wave', rating: [4.8, 380] },
  { id: 'off-surf-aluguel', est: 'est-surf', cat: 'deportes', title: ['Alquiler de tabla por día', 'Aluguel de prancha diária'], desc: ['Tablas funboard y longboard.', 'Pranchas funboard e longboard.'], mode: 'person', price: 9000, cap: 15, tone: '#38BDF8', icon: 'wave', rating: [4.5, 120] },
  { id: 'off-kite-aula', est: 'est-kite', cat: 'deportes', title: ['Clase de kitesurf 3 h', 'Aula de kitesurf 3h'], desc: ['Equipo completo y radio en el casco.', 'Equipamento completo e rádio no capacete.'], mode: 'person', price: 45000, cap: 4, tone: '#0284C7', icon: 'wave', rating: [4.7, 76] },
  { id: 'off-kite-sup', est: 'est-kite', cat: 'deportes', title: ['Stand up paddle 1 h', 'Stand up paddle 1h'], desc: ['En la laguna, ideal para principiantes.', 'Na lagoa, ideal para iniciantes.'], mode: 'person', price: 8000, ref: true, promo: { kind: 'last_minute', bps: 2000, from: 0, to: 1, remaining: 3 }, cap: 8, tone: '#06B6D4', icon: 'wave', rating: [4.6, 98] },

  // Traslados
  { id: 'off-rota-gig', est: 'est-rota', cat: 'traslados', title: ['Traslado privado aeropuerto GIG – Búzios', 'Transfer privativo aeroporto GIG – Búzios'], desc: ['Hasta 4 personas con equipaje, 2 h 45.', 'Até 4 pessoas com bagagem, 2h45.'], mode: 'group', price: 65000, promo: { kind: 'early_booking', bps: 1000, minDaysAhead: 14 }, cap: 6, tone: '#334155', icon: 'car', rating: [4.8, 520] },
  { id: 'off-rota-cabo-frio', est: 'est-rota', cat: 'traslados', title: ['Traslado privado aeropuerto Cabo Frío', 'Transfer privativo aeroporto Cabo Frio'], desc: ['Hasta 4 personas, 40 min.', 'Até 4 pessoas, 40 min.'], mode: 'group', price: 25000, cap: 6, tone: '#475569', icon: 'car', rating: [4.7, 180] },
  { id: 'off-rota-compartilhado', est: 'est-rota', cat: 'traslados', title: ['Traslado compartido a Río', 'Transfer compartilhado para o Rio'], desc: ['Van con aire, salidas a las 8 h y 15 h.', 'Van com ar, saídas às 8h e 15h.'], mode: 'person', price: 15000, cap: 14, tone: '#64748B', icon: 'car', rating: [4.4, 300] },

  // Flow Shopping (productos, Click & Collect)
  { id: 'off-biquini-ondas', est: 'est-biquini', cat: 'moda-playa', title: ['Bikini Ondas', 'Biquíni Ondas'], desc: ['Estampa exclusiva, tejido con protección UV.', 'Estampa exclusiva, tecido com proteção UV.'], mode: 'product', price: 18900, ref: true, promo: { kind: 'percent', bps: 2000 }, variants: [['p', 'Talla P', 'Tamanho P', 4], ['m', 'Talla M', 'Tamanho M', 6], ['g', 'Talla G', 'Tamanho G', 0]], tone: '#F472B6', icon: 'bag', rating: [4.7, 96] },
  { id: 'off-biquini-saida', est: 'est-biquini', cat: 'moda-playa', title: ['Salida de playa de crochet', 'Saída de praia de crochê'], desc: ['Hecha a mano, talla única.', 'Feita à mão, tamanho único.'], mode: 'product', price: 22900, variants: [['unica', 'Talla única', 'Tamanho único', 5]], tone: '#FB7185', icon: 'bag', rating: [4.8, 40] },
  { id: 'off-biquini-chapeu', est: 'est-biquini', cat: 'moda-playa', title: ['Sombrero de paja', 'Chapéu de palha'], desc: ['Ala ancha, cinta de colores.', 'Aba larga, fita colorida.'], mode: 'product', price: 8900, promo: { kind: 'fixed', cents: 1500 }, variants: [['natural', 'Natural', 'Natural', 12], ['preto', 'Cinta negra', 'Fita preta', 3]], tone: '#FBBF24', icon: 'bag', rating: [4.5, 70] },
  { id: 'off-linho-camisa', est: 'est-linho', cat: 'ropa', title: ['Camisa de lino', 'Camisa de linho'], desc: ['100 % lino, corte relajado.', '100% linho, corte relaxado.'], mode: 'product', price: 26900, variants: [['p', 'Talla P', 'Tamanho P', 3], ['m', 'Talla M', 'Tamanho M', 5], ['g', 'Talla G', 'Tamanho G', 4], ['gg', 'Talla GG', 'Tamanho GG', 1]], tone: '#E7E5E4', icon: 'bag', rating: [4.6, 52] },
  { id: 'off-linho-vestido', est: 'est-linho', cat: 'ropa', title: ['Vestido midi de lino', 'Vestido midi de linho'], desc: ['Ligero y fresco para el verano.', 'Leve e fresco para o verão.'], mode: 'product', price: 32900, ref: true, promo: { kind: 'season', bps: 1500, from: 0, to: 29 }, variants: [['areia', 'Arena', 'Areia', 4], ['azul', 'Azul mar', 'Azul mar', 2], ['terracota', 'Terracota', 'Terracota', 0]], tone: '#D6D3D1', icon: 'bag', rating: [4.8, 31] },
  { id: 'off-prancha-kit', est: 'est-prancha', cat: 'surf-sup', title: ['Kit parafina + leash', 'Kit parafina + leash'], desc: ['Leash 6 pies y dos parafinas tropicales.', 'Leash 6 pés e duas parafinas tropicais.'], mode: 'product', price: 7900, variants: [['unico', 'Único', 'Único', 20]], tone: '#22D3EE', icon: 'wave', rating: [4.4, 60] },
  { id: 'off-prancha-lycra', est: 'est-prancha', cat: 'surf-sup', title: ['Lycra UV50+', 'Lycra UV50+'], desc: ['Manga larga, secado rápido.', 'Manga longa, secagem rápida.'], mode: 'product', price: 15900, promo: { kind: 'two_for_one' }, variants: [['p', 'Talla P', 'Tamanho P', 6], ['m', 'Talla M', 'Tamanho M', 8], ['g', 'Talla G', 'Tamanho G', 5]], tone: '#0891B2', icon: 'wave', rating: [4.5, 44] },
  { id: 'off-prancha-sup', est: 'est-prancha', cat: 'surf-sup', title: ['Tabla SUP inflable', 'Prancha SUP inflável'], desc: ['10\'6" con remo, bomba y mochila.', '10\'6" com remo, bomba e mochila.'], mode: 'product', price: 289000, variants: [['unico', 'Único', 'Único', 2]], tone: '#0E7490', icon: 'wave', rating: [4.9, 12] },
  { id: 'off-atelie-escuna', est: 'est-atelie', cat: 'souvenirs', title: ['Escuna en miniatura artesanal', 'Escuna em miniatura artesanal'], desc: ['Madera reciclada, pintada a mano.', 'Madeira reciclada, pintada à mão.'], mode: 'product', price: 6900, variants: [['unico', 'Único', 'Único', 9]], tone: '#A16207', icon: 'gift', rating: [4.7, 85] },
  { id: 'off-atelie-ima', est: 'est-atelie', cat: 'souvenirs', title: ['Kit imán + llavero de Búzios', 'Kit ímã + chaveiro de Búzios'], desc: ['Recuerdo clásico de la península.', 'Lembrança clássica da península.'], mode: 'product', price: 2900, ref: true, promo: { kind: 'two_for_one' }, variants: [['unico', 'Único', 'Único', 40]], tone: '#EAB308', icon: 'gift', rating: [4.3, 150] },
  { id: 'off-atelie-ceramica', est: 'est-atelie', cat: 'souvenirs', title: ['Cuenco de cerámica', 'Tigela de cerâmica'], desc: ['Esmalte inspirado en el mar de Búzios.', 'Esmalte inspirado no mar de Búzios.'], mode: 'product', price: 12900, variants: [['azul', 'Azul', 'Azul', 5], ['verde', 'Verde agua', 'Verde água', 3]], tone: '#2563EB', icon: 'gift', rating: [4.8, 27] },
  { id: 'off-brilho-colar', est: 'est-brilho', cat: 'joyeria-lentes', title: ['Collar de plata con caracola', 'Colar de prata com búzio'], desc: ['Plata 925, cadena de 45 cm.', 'Prata 925, corrente de 45 cm.'], mode: 'product', price: 24900, ref: true, promo: { kind: 'percent', bps: 1000 }, variants: [['unico', 'Único', 'Único', 7]], tone: '#94A3B8', icon: 'star', rating: [4.9, 63] },
  { id: 'off-brilho-oculos', est: 'est-brilho', cat: 'joyeria-lentes', title: ['Lentes de sol UV400', 'Óculos de sol UV400'], desc: ['Lentes polarizadas, estuche incluido.', 'Lentes polarizadas, estojo incluso.'], mode: 'product', price: 19900, variants: [['preto', 'Negro', 'Preto', 6], ['tartaruga', 'Carey', 'Tartaruga', 4]], tone: '#1F2937', icon: 'star', rating: [4.6, 48] },
  { id: 'off-brilho-pulseira', est: 'est-brilho', cat: 'joyeria-lentes', title: ['Pulsera de conchas', 'Pulseira de conchas'], desc: ['Ajustable, conchas naturales.', 'Ajustável, conchas naturais.'], mode: 'product', price: 9900, ref: true, promo: { kind: 'last_minute', bps: 3000, from: 0, to: 1, remaining: 5 }, variants: [['unico', 'Único', 'Único', 15]], tone: '#FDE68A', icon: 'gift', rating: [4.5, 34] },
];

function buildPromotion(spec: PromoSpec, today: string): DemoPromotion {
  const defaultTo = spec.kind === 'last_minute' ? 1 : 29;
  return {
    kind: spec.kind,
    label: PROMO_LABELS[spec.kind](spec),
    valueBps: spec.bps,
    valueCents: spec.cents,
    startsOn: addDays(today, spec.from ?? 0),
    endsOn: addDays(today, spec.to ?? defaultTo),
    remainingUnits: spec.remaining,
    minDaysAhead: spec.kind === 'early_booking' ? spec.minDaysAhead ?? 14 : undefined,
  };
}

/** Cupo libre por fecha: determinista por oferta, con fines de semana más llenos y días agotados de ejemplo. */
function buildInventory(spec: OfferSpec, today: string): Record<string, number> {
  const rand = createRandom(seedFrom(spec.id));
  const cap = spec.cap ?? 10;
  const out: Record<string, number> = {};
  windowDates(today).forEach((date, i) => {
    const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
    const weekend = weekday === 5 || weekday === 6;
    const booked = rand.int(0, Math.floor(cap * (weekend ? 0.8 : 0.5)));
    let free = Math.max(0, cap - booked);
    if (i <= 1) {
      // Hoy y mañana siempre con algo libre (salvo agotado explícito) para que la demo se pueda recorrer.
      free = Math.max(free, Math.min(cap, Math.max(2, spec.promo?.remaining ?? 0)));
    }
    if (spec.soldOut?.includes(i)) {
      free = 0;
    }
    out[date] = free;
  });
  return out;
}

export function buildOffers(today: string): DemoOffer[] {
  return OFFERS.map(spec => {
    const variants: DemoVariant[] | undefined = spec.variants?.map(([id, es, pt, stock]) => ({ id, label: l(es, pt), stock }));
    const offer: DemoOffer = {
      id: spec.id,
      establishmentId: spec.est,
      categoryId: spec.cat,
      title: l(...spec.title),
      description: l(...spec.desc),
      priceMode: spec.mode,
      basePriceCents: spec.price,
      referencePriceCents: spec.ref ? spec.price : undefined,
      promotion: spec.promo ? buildPromotion(spec.promo, today) : undefined,
      freeUnitsByDate: spec.mode === 'product' ? undefined : buildInventory(spec, today),
      variants,
      image: { kind: 'tone', tone: spec.tone, icon: spec.icon },
      pickupNote: spec.mode === 'product' ? PICKUP : undefined,
      minAge: spec.minAge,
      tags: (spec.tags ?? []).map(([es, pt]) => l(es, pt)),
      rating: spec.rating ? { average: spec.rating[0], count: spec.rating[1] } : undefined,
    };
    return offer;
  });
}

/** Oferta de ejemplo creada al dar de alta un establecimiento demostrativo. */
export function buildSampleOffer(params: {
  id: string;
  establishmentId: string;
  categoryId: string;
  mode: DemoPriceMode;
  title: string;
  priceCents: number;
  icon: IconName;
  today: string;
  minAge?: number;
}): DemoOffer {
  const { id, establishmentId, categoryId, mode, title, priceCents, icon, today, minAge } = params;
  const inventory: Record<string, number> = {};
  windowDates(today).forEach(date => {
    inventory[date] = mode === 'night' ? 3 : 10;
  });
  return {
    id,
    establishmentId,
    categoryId,
    title: l(title, title),
    description: l('Oferta de ejemplo creada en el alta demostrativa.', 'Oferta de exemplo criada no cadastro demonstrativo.'),
    priceMode: mode,
    basePriceCents: priceCents,
    freeUnitsByDate: mode === 'product' ? undefined : inventory,
    variants: mode === 'product' ? [{ id: 'unico', label: l('Único', 'Único'), stock: 10 }] : undefined,
    image: { kind: 'tone', tone: '#0F766E', icon },
    pickupNote: mode === 'product' ? PICKUP : undefined,
    minAge,
    tags: [l('Nuevo', 'Novo')],
  };
}
