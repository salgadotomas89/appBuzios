import Svg, { Circle, Path } from 'react-native-svg';

export type IconName =
  | 'search'
  | 'chevron'
  | 'boat'
  | 'music'
  | 'buggy'
  | 'bed'
  | 'food'
  | 'compass'
  | 'user'
  | 'star'
  | 'bag'
  | 'heart'
  | 'share'
  | 'qr'
  | 'chart'
  | 'gift'
  | 'car'
  | 'wave'
  | 'percent'
  | 'clock'
  | 'bell'
  | 'home'
  | 'plus'
  | 'check'
  | 'ticket'
  | 'shield';

type Props = {
  name: IconName;
  size?: number;
  color?: string;
};

export function Icon({ name, size = 24, color = '#1E1E1E' }: Props) {
  const stroke = {
    stroke: color,
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  };

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'search' && (
        <>
          <Circle cx="11" cy="11" r="6.5" {...stroke} />
          <Path d="M16 16l4 4" {...stroke} />
        </>
      )}
      {name === 'chevron' && <Path d="M9 5l7 7-7 7" {...stroke} />}
      {name === 'boat' && (
        <>
          <Path d="M3 15h18l-2.5 4.5h-13z" {...stroke} />
          <Path d="M12 3v12M12 4l6 8h-6M12 6l-5 6h5" {...stroke} />
        </>
      )}
      {name === 'music' && (
        <>
          <Path d="M9 18V6l11-2v12" {...stroke} />
          <Circle cx="6.5" cy="18" r="2.5" {...stroke} />
          <Circle cx="17.5" cy="16" r="2.5" {...stroke} />
        </>
      )}
      {name === 'buggy' && (
        <>
          <Path d="M3 15v-3l3-1 2.5-4h6l2 4 4 1v3" {...stroke} />
          <Path d="M9.5 15h5" {...stroke} />
          <Circle cx="6.5" cy="16" r="2.5" {...stroke} />
          <Circle cx="17.5" cy="16" r="2.5" {...stroke} />
        </>
      )}
      {name === 'bed' && (
        <>
          <Path d="M3 7v12M3 15h18v4M21 15v-3a3 3 0 0 0-3-3h-7v6" {...stroke} />
          <Circle cx="7" cy="11.5" r="1.8" {...stroke} />
        </>
      )}
      {name === 'star' && (
        <Path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" {...stroke} />
      )}
      {name === 'user' && (
        <>
          <Circle cx="12" cy="8.5" r="3.5" {...stroke} />
          <Path d="M5 20c1.2-3.6 4-5.5 7-5.5s5.8 1.9 7 5.5" {...stroke} />
        </>
      )}
      {name === 'bag' && (<><Path d="M5 8h14l-1 12H6z" {...stroke} /><Path d="M9 8V6a3 3 0 0 1 6 0v2" {...stroke} /></>)}
      {name === 'heart' && (<Path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" {...stroke} />)}
      {name === 'share' && (<><Circle cx="6" cy="12" r="2.5" {...stroke} /><Circle cx="18" cy="6" r="2.5" {...stroke} /><Circle cx="18" cy="18" r="2.5" {...stroke} /><Path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6" {...stroke} /></>)}
      {name === 'qr' && (<><Path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z" {...stroke} /><Path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2" {...stroke} /></>)}
      {name === 'chart' && (<><Path d="M4 20h16" {...stroke} /><Path d="M7 16v-5M12 16V7M17 16v-8" {...stroke} /></>)}
      {name === 'gift' && (<><Path d="M4 10h16v3H4zM6 13h12v7H6zM12 10v10" {...stroke} /><Path d="M12 10c-2-4-6-3-5 0M12 10c2-4 6-3 5 0" {...stroke} /></>)}
      {name === 'car' && (<><Path d="M4 16v-4l2-5h12l2 5v4z" {...stroke} /><Circle cx="7.5" cy="16.5" r="1.8" {...stroke} /><Circle cx="16.5" cy="16.5" r="1.8" {...stroke} /></>)}
      {name === 'wave' && (<Path d="M3 10c3-3 6 3 9 0s6 3 9 0M3 16c3-3 6 3 9 0s6 3 9 0" {...stroke} />)}
      {name === 'percent' && (<><Path d="M18 6L6 18" {...stroke} /><Circle cx="7.5" cy="7.5" r="2" {...stroke} /><Circle cx="16.5" cy="16.5" r="2" {...stroke} /></>)}
      {name === 'clock' && (<><Circle cx="12" cy="12" r="8.5" {...stroke} /><Path d="M12 7.5V12l3 2" {...stroke} /></>)}
      {name === 'bell' && (<><Path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" {...stroke} /><Path d="M10 20a2 2 0 0 0 4 0" {...stroke} /></>)}
      {name === 'home' && (<Path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" {...stroke} />)}
      {name === 'plus' && (<Path d="M12 5v14M5 12h14" {...stroke} />)}
      {name === 'check' && (<Path d="M5 12.5l4.5 4.5L19 7.5" {...stroke} />)}
      {name === 'ticket' && (<><Path d="M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4z" {...stroke} /><Path d="M14 7v10" {...stroke} /></>)}
      {name === 'shield' && (<Path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z" {...stroke} />)}
      {name === 'compass' && (
        <>
          <Circle cx="12" cy="12" r="8.5" {...stroke} />
          <Path d="M15.5 8.5l-2 5-5 2 2-5z" {...stroke} />
        </>
      )}
      {name === 'food' && (
        <>
          <Path d="M7 3v18M4.5 3v5a2.5 2.5 0 0 0 5 0V3" {...stroke} />
          <Path d="M17 21V3c-2 1.5-3 4-3 7v4h3" {...stroke} />
        </>
      )}
    </Svg>
  );
}
