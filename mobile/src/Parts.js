import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, RadialGradient, Stop } from 'react-native-svg';
import { colours, styles } from './theme';

export function Button({ children, onPress, main = false, on = false, style }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress}
      style={({ pressed }) => [styles.button, on && styles.buttonOn, main && styles.buttonMain, pressed && { opacity: 0.7 }, style]}>
      <Text style={[styles.label, main && styles.labelMain]}>{children}</Text>
    </Pressable>
  );
}

/** The eclipse from the extension. `light` runs from 0, covered, to 1, clear. */
export function Eclipse({ light, size = 190 }) {
  const slide = light * 2.05 * 50;
  return (
    <View accessible accessibilityLabel={`${Math.round(light * 100)} percent of the light is back.`} style={{ alignItems: 'center' }}>
      <Svg width={size} height={size} viewBox="-95 -95 190 190">
        <Defs>
          <RadialGradient id="sun" cx="63%" cy="59%" r="62%">
            <Stop offset="0" stopColor="#FFFFFF" /><Stop offset="0.42" stopColor="#FFF4D8" /><Stop offset="0.74" stopColor="#FFCF85" />
            <Stop offset="0.93" stopColor="#FF9D4D" /><Stop offset="1" stopColor="#F4732C" />
          </RadialGradient>
          <RadialGradient id="halo" cx="50%" cy="50%" r="50%">
            <Stop offset="0.3" stopColor="#FFC07A" stopOpacity="0.5" /><Stop offset="0.6" stopColor="#FF9C4A" stopOpacity="0.16" /><Stop offset="1" stopColor="#FF7A30" stopOpacity="0" />
          </RadialGradient>
          <ClipPath id="disc"><Circle r="50" /></ClipPath>
        </Defs>
        <Circle r="95" cx={14 * (1 - light)} cy={9 * (1 - light)} fill="url(#halo)" opacity={0.35 + light * 0.65} />
        <G clipPath="url(#disc)">
          <Circle r="50" fill="url(#sun)" />
          <Circle r="50.5" cx={-0.83 * slide} cy={-0.56 * slide} fill={colours.page} />
        </G>
        <Circle r="50" fill="none" stroke="#FFF3DA" strokeOpacity="0.4" strokeWidth="0.8" />
      </Svg>
    </View>
  );
}
