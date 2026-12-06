// Publicaciones e historias FICTICIAS del feed Flow. Los enlaces «de Instagram/TikTok» apuntan a example.com
// (dominio reservado por la IANA para ejemplos, RFC 2606): así nunca enlazan a una cuenta o publicación real, y
// la interfaz solo muestra una tarjeta con el enlace (la demo no carga reproductores externos).

import type { DemoPost, DemoPostSource, Localized } from '../types';
import type { IconName } from '../../components/Icon';

const HOUR_MS = 60 * 60 * 1000;

type PostSpec = [
  id: string,
  est: string,
  offer: string | undefined,
  source: DemoPostSource,
  kind: 'story' | 'post',
  sponsored: boolean,
  hoursAgo: number,
  likes: number,
  tone: string,
  icon: IconName,
  es: string,
  pt: string,
];

const POSTS: PostSpec[] = [
  // Historias (últimas 24 h)
  ['story-escuna-sol-1', 'est-escuna-sol', 'off-escuna-sol-12', 'own_video', 'story', true, 1, 342, '#0284C7', 'boat', 'Mar cristalino hoy en Azeda. ¡Quedan lugares para las 14 h!', 'Mar cristalino hoje na Azeda. Ainda há lugares para as 14h!'],
  ['story-party-1', 'est-party-boat', 'off-party-openbar', 'instagram', 'story', true, 2, 811, '#DB2777', 'music', 'Flow Agora: 25 % en la fiesta de esta tarde.', 'Flow Agora: 25% na festa de hoje à tarde.'],
  ['story-mar-azul-1', 'est-mar-azul', 'off-mar-azul-standard', 'own_photo', 'story', false, 3, 128, '#0E7490', 'bed', 'Desayuno servido frente a Geribá.', 'Café servido de frente para Geribá.'],
  ['story-maresia-1', 'est-maresia', 'off-maresia-degustacao', 'own_photo', 'story', false, 4, 205, '#B91C1C', 'food', 'Llegó la langosta fresca para el menú degustación.', 'Chegou lagosta fresca para o menu degustação.'],
  ['story-dunas-1', 'est-dunas', 'off-dunas-sunset', 'tiktok', 'story', false, 5, 96, '#F59E0B', 'buggy', 'Atardecer en la Rasa: 2 buggys libres hoy.', 'Pôr do sol na Rasa: 2 buggys livres hoje.'],
  ['story-noite-1', 'est-noite-alta', 'off-noite-pista', 'instagram', 'story', true, 6, 1200, '#4C1D95', 'ticket', 'Este sábado: DJ invitado. Entradas anticipadas con 20 %.', 'Neste sábado: DJ convidado. Entradas antecipadas com 20%.'],
  ['story-biquini-1', 'est-biquini', 'off-biquini-ondas', 'own_photo', 'story', false, 8, 174, '#F472B6', 'bag', 'Nueva colección Ondas: resérvala y retírala en la tienda.', 'Nova coleção Ondas: reserve e retire na loja.'],
  ['story-surf-1', 'est-surf', 'off-surf-aula', 'own_video', 'story', false, 10, 88, '#0EA5E9', 'wave', 'Olas de un metro en Geribá: día perfecto para empezar.', 'Ondas de um metro em Geribá: dia perfeito para começar.'],
  ['story-kite-1', 'est-kite', 'off-kite-sup', 'own_photo', 'story', false, 12, 41, '#06B6D4', 'wave', 'Laguna espejada esta mañana para SUP.', 'Lagoa espelhada hoje cedo para SUP.'],
  ['story-brilho-1', 'est-brilho', 'off-brilho-pulseira', 'instagram', 'story', false, 14, 63, '#FDE68A', 'gift', 'Últimas 5 pulseras con 30 % hoy.', 'Últimas 5 pulseiras com 30% hoje.'],
  ['story-brisa-1', 'est-brisa', 'off-brisa-dayuse', 'own_video', 'story', true, 18, 450, '#1D4ED8', 'wave', 'Day use: la piscina infinita te espera.', 'Day use: a piscina de borda infinita te espera.'],
  ['story-quintal-1', 'est-quintal', 'off-quintal-brunch', 'own_photo', 'story', false, 20, 77, '#CA8A04', 'food', 'Pan de masa madre recién horneado.', 'Pão de fermentação natural saindo do forno.'],

  // Publicaciones permanentes
  ['post-escuna-sol-1', 'est-escuna-sol', 'off-escuna-sol-12', 'instagram', 'post', true, 26, 2310, '#0284C7', 'boat', '12 playas en un paseo: 2×1 esta semana.', '12 praias em um passeio: 2×1 nesta semana.'],
  ['post-escuna-sol-2', 'est-escuna-sol', 'off-escuna-sol-sunset', 'own_photo', 'post', false, 50, 980, '#EA580C', 'boat', 'El atardecer más lindo de Búzios, desde el mar.', 'O pôr do sol mais lindo de Búzios, do mar.'],
  ['post-golfinho-1', 'est-golfinho', 'off-golfinho-almoco', 'own_photo', 'post', false, 70, 410, '#0891B2', 'food', 'Moqueca a bordo entre isla e isla.', 'Moqueca a bordo entre uma ilha e outra.'],
  ['post-lancha-1', 'est-lancha', 'off-lancha-privada', 'tiktok', 'post', true, 30, 1530, '#1E40AF', 'boat', 'Tu propia lancha por 4 horas: ruta a tu elección.', 'Sua própria lancha por 4 horas: roteiro à sua escolha.'],
  ['post-party-1', 'est-party-boat', 'off-party-camarote', 'tiktok', 'post', false, 40, 3120, '#9D174D', 'music', 'Así fue la fiesta del sábado. Solo +18.', 'Assim foi a festa de sábado. Só +18.'],
  ['post-mar-azul-1', 'est-mar-azul', 'off-mar-azul-master', 'own_photo', 'post', false, 60, 640, '#155E75', 'bed', 'Suite Master: despertar con vista a Geribá.', 'Suíte Master: acordar com vista para Geribá.'],
  ['post-coqueiros-1', 'est-coqueiros', 'off-coqueiros-duplo', 'own_photo', 'post', false, 90, 220, '#15803D', 'bed', 'Nuestro jardín tropical a 3 minutos de la Ferradura.', 'Nosso jardim tropical a 3 minutos da Ferradura.'],
  ['post-brisa-1', 'est-brisa', 'off-brisa-deluxe', 'instagram', 'post', true, 34, 1870, '#1E3A8A', 'bed', 'Temporada de verano: 12 % en la Deluxe para tus fechas.', 'Temporada de verão: 12% no Deluxe para suas datas.'],
  ['post-maresia-1', 'est-maresia', 'off-maresia-casal', 'own_photo', 'post', false, 80, 760, '#991B1B', 'heart', 'Cena pie en la arena para dos.', 'Jantar pé na areia para dois.'],
  ['post-peixe-1', 'est-peixe', 'off-peixe-dois', 'own_photo', 'post', false, 110, 190, '#C2410C', 'food', 'Pescado del día a la brasa, pie en la arena.', 'Peixe do dia na brasa, pé na areia.'],
  ['post-dunas-1', 'est-dunas', 'off-dunas-3h', 'own_video', 'post', true, 46, 1100, '#D97706', 'buggy', '10 playas en 3 horas. Reserva con 10 días y ahorra 10 %.', '10 praias em 3 horas. Reserve com 10 dias e economize 10%.'],
  ['post-trilhas-1', 'est-trilhas', 'off-trilhas-mirantes', 'own_photo', 'post', false, 130, 270, '#16A34A', 'compass', 'Mirador al amanecer: vale cada paso.', 'Mirante ao amanhecer: vale cada passo.'],
  ['post-coral-1', 'est-coral', 'off-coral-batismo', 'instagram', 'post', false, 100, 540, '#0F766E', 'wave', 'Tu primer buceo con tortugas.', 'Seu primeiro mergulho com tartarugas.'],
  ['post-surf-1', 'est-surf', 'off-surf-aula', 'tiktok', 'post', false, 150, 860, '#0EA5E9', 'wave', 'De cero a la primera ola en 2 horas.', 'Do zero à primeira onda em 2 horas.'],
  ['post-rota-1', 'est-rota', 'off-rota-gig', 'own_photo', 'post', false, 200, 95, '#334155', 'car', 'Del aeropuerto a tu pousada sin escalas.', 'Do aeroporto à sua pousada sem escalas.'],
  ['post-linho-1', 'est-linho', 'off-linho-vestido', 'instagram', 'post', false, 120, 330, '#D6D3D1', 'bag', 'Vestido midi de lino: 15 % en temporada.', 'Vestido midi de linho: 15% na temporada.'],
  ['post-atelie-1', 'est-atelie', 'off-atelie-escuna', 'own_photo', 'post', false, 170, 140, '#A16207', 'gift', 'Cada escuna en miniatura es única.', 'Cada escuna em miniatura é única.'],
  ['post-noite-1', 'est-noite-alta', 'off-noite-camarote', 'own_video', 'post', false, 75, 1980, '#581C87', 'star', 'Camarotes para el fin de semana. Solo +18.', 'Camarotes para o fim de semana. Só +18.'],
  ['post-onda-1', 'est-onda', undefined, 'own_photo', 'post', false, 220, 160, '#7C3AED', 'home', 'Noche de pizzas en el hostel: ¡ven a conocer gente!', 'Noite da pizza no hostel: venha conhecer gente!'],
];

function exampleUrl(source: DemoPostSource, id: string): string | undefined {
  if (source === 'instagram') {
    return `https://example.com/demo/instagram/${id}`;
  }
  if (source === 'tiktok') {
    return `https://example.com/demo/tiktok/${id}`;
  }
  return undefined;
}

export function buildPosts(now: Date): DemoPost[] {
  return POSTS.map(([id, est, offer, source, kind, sponsored, hoursAgo, likes, tone, icon, es, pt]) => {
    const caption: Localized = { es, pt };
    return {
      id,
      establishmentId: est,
      offerId: offer,
      source,
      caption,
      sponsored,
      kind,
      externalUrl: exampleUrl(source, id),
      image: { kind: 'tone', tone, icon },
      likes,
      publishedAt: new Date(now.getTime() - hoursAgo * HOUR_MS).toISOString(),
    };
  });
}
