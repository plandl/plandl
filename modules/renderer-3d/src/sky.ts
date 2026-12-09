import { Color, Vector3 } from "three";
import { Sky } from "three/examples/jsm/objects/Sky.js";
import type { ShaderMaterial } from "three";

// The sky behind the model: three.js's Sky (the Preetham daylight model, with its own drawn clouds), lit by the same
// sun as the model, so the bright side, the sunset glow and the shadows agree. Nothing is downloaded, and the clouds
// stand still (fixed time), so the same plan, day and hour look the same every time.
// The Sky shader has Y up; the model has Z up, so the view direction and the sun are turned to its axes. After dusk
// the sky fades to the flat night colours of daylight.ts, which the Preetham model does not draw, with an afterglow
// along the horizon on the sun's side (afterglow), so dusk and dawn stay dramatic through twilight. Facing away from the
// sun round sunset (antitwilight), the Preetham sky has dimmed to a dull brown; there a blue-grey band, the Earth's
// shadow, rises from the horizon under the pink Belt of Venus, with a dusky blue above.

/** How far the sky box reaches round the camera, in metres: inside the camera's far plane in every direction. */
const SKY_SIZE = 400;

/**
 * How far the sky has handed over to the flat twilight and night colours with the sun `altitude` degrees up: none
 * from 1° up, all from 2° down, where the Preetham sky has gone dark, smoothly in between.
 */
export function twilight(altitude: number): number {
  const t = Math.min(1, Math.max(0, (1 - altitude) / 3));
  return t * t * (3 - 2 * t);
}

/** The afterglow's colour as the sun sinks: orange at the horizon, red, crimson, then a dim purple deep in twilight. */
const GLOW: ReadonlyArray<readonly [number, readonly [number, number, number]]> = [
  [0, [255, 150, 80]],
  [-3, [245, 98, 70]],
  [-6, [190, 66, 96]],
  [-10, [92, 54, 112]]
];

/**
 * The glow along the horizon on the sun's side with the sun `altitude` degrees up: its colour, and its strength from
 * 0 to 1. It rises as the Preetham sky hands over (twilight), is full to 4° below the horizon, and fades out by 12°
 * below, the end of nautical twilight. The same before sunrise, since it goes by the altitude alone.
 */
export function afterglow(altitude: number): { colour: string; strength: number } {
  const fade = Math.min(1, Math.max(0, (-4 - altitude) / 8));
  const strength = twilight(altitude) * (1 - fade * fade * (3 - 2 * fade));
  let rgb = GLOW[GLOW.length - 1]![1];
  if (altitude >= GLOW[0]![0]) rgb = GLOW[0]![1];
  else {
    for (let k = 0; k < GLOW.length - 1; k += 1) {
      const [high, upper] = GLOW[k]!;
      const [low, lower] = GLOW[k + 1]!;
      if (altitude > high || altitude < low) continue;
      const t = (high - altitude) / (high - low);
      rgb = [0, 1, 2].map((c) => upper[c]! + (lower[c]! - upper[c]!) * t) as unknown as readonly [number, number, number];
      break;
    }
  }
  return { colour: `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`, strength };
}

const smooth = (t: number): number => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

/**
 * The sky facing away from the sun round sunset and sunrise, with the sun `altitude` degrees up: how strong the
 * Earth's shadow and the Belt of Venus are, from 0 to 1 (coming in from 6° up, full from 1° up to 4° down, gone by 9°
 * down); how high the shadow's top stands above the horizon, as the sine of its elevation (on the horizon until the sun
 * sets, about 7° up once it is 6° down); and how bright they are, dimming as the sun sinks.
 */
export function antitwilight(altitude: number): { strength: number; shadow: number; light: number } {
  return {
    strength: smooth((6 - altitude) / 5) * (1 - smooth((-4 - altitude) / 5)),
    shadow: 0.12 * Math.min(1, Math.max(0, -altitude / 6)),
    light: 0.75 - 0.4 * Math.min(1, Math.max(0, -altitude / 8))
  };
}

export class SkyDome {
  readonly mesh = new Sky();
  private readonly material = this.mesh.material as ShaderMaterial;
  private readonly night = { value: new Color("#101a2d") };
  private readonly fade = { value: 0 };
  private readonly glowColour = { value: new Color("#ff9650") };
  private readonly glowStrength = { value: 0 };
  private readonly antiStrength = { value: 0 };
  private readonly shadowRise = { value: 0 };
  private readonly antiLight = { value: 0.75 };

  constructor() {
    this.mesh.scale.setScalar(SKY_SIZE);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1;
    const uniforms = this.material.uniforms;
    uniforms["turbidity"]!.value = 3;
    uniforms["rayleigh"]!.value = 1.2;
    uniforms["mieCoefficient"]!.value = 0.004;
    uniforms["mieDirectionalG"]!.value = 0.85;
    uniforms["cloudCoverage"]!.value = 0.35;
    uniforms["cloudDensity"]!.value = 0.45;
    uniforms["cloudElevation"]!.value = 0.55;
    uniforms["nightColour"] = this.night;
    uniforms["nightFade"] = this.fade;
    uniforms["glowColour"] = this.glowColour;
    uniforms["glowStrength"] = this.glowStrength;
    uniforms["antiStrength"] = this.antiStrength;
    uniforms["shadowRise"] = this.shadowRise;
    uniforms["antiLight"] = this.antiLight;
    // Z up to Y up: (x, y, z) becomes (x, z, -y), a turn about the X axis.
    this.material.fragmentShader = this.material.fragmentShader
      .replace("uniform float time;", "uniform float time;\n\t\tuniform vec3 nightColour;\n\t\tuniform float nightFade;\n\t\tuniform vec3 glowColour;\n\t\tuniform float glowStrength;\n\t\tuniform float antiStrength;\n\t\tuniform float shadowRise;\n\t\tuniform float antiLight;")
      .replace(
        "vec3 direction = normalize( vWorldPosition - cameraPosition );",
        "vec3 toward = normalize( vWorldPosition - cameraPosition );\n\t\t\tvec3 direction = vec3( toward.x, toward.z, -toward.y );"
      )
      .replace(
        "gl_FragColor = vec4( texColor, 1.0 );",
        // Twilight: the flat colour, lighter towards the horizon and most on the sun's side, and the afterglow, a band
        // along the horizon, strongest under the sun and faint all the way round. It is mixed in, not added, so it stays
        // below where the renderer's neutral tone mapping would wash it out to pink and white.
        `vec2 flatSun = vSunDirection.xz / max( length( vSunDirection.xz ), 1e-4 );
			vec2 flatView = direction.xz / max( length( direction.xz ), 1e-4 );
			float sunSide = max( dot( flatSun, flatView ), 0.0 );
			float low = 1.0 - max( direction.y, 0.0 );
			float glow = pow( low, 3.0 ) * ( 0.5 + 0.5 * sunSide );
			vec3 twilight = nightColour * ( 0.7 + 0.7 * glow );
			twilight = mix( twilight, glowColour * 0.8, glowStrength * pow( low, 5.0 ) * ( 0.15 + 0.85 * pow( sunSide, 2.0 ) ) );
			vec3 sky = mix( texColor, twilight, nightFade );
			// Away from the sun: the Earth's shadow, blue-grey, up to shadowRise; the pink Belt of Venus over it; a dusky
			// blue above; most opposite the sun, and none towards the zenith.
			float away = smoothstep( 0.3, 1.0, 0.5 - 0.5 * dot( flatSun, flatView ) );
			float rise = max( direction.y, 0.0 );
			float belt = shadowRise + 0.07;
			vec3 band = mix( vec3( 0.66, 0.40, 0.50 ), vec3( 0.30, 0.34, 0.52 ), smoothstep( belt, belt + 0.3, rise ) );
			band = mix( vec3( 0.22, 0.26, 0.38 ), band, smoothstep( shadowRise - 0.025, shadowRise + 0.005, rise ) );
			float reach = 1.0 - smoothstep( 0.35, 0.8, rise );
			sky = mix( sky, band * antiLight, antiStrength * away * reach );
			gl_FragColor = vec4( sky, 1.0 );`
      );
  }

  /**
   * Lights the sky from the sun `direction` (towards the sun, Z up) at `altitude` degrees; below the horizon it
   * fades to `night`, the flat sky colour daylight.ts gives for that altitude, with the afterglow over it.
   */
  update(direction: { x: number; y: number; z: number }, altitude: number, night: string): void {
    const sun = new Vector3(direction.x, direction.z, -direction.y).normalize();
    (this.material.uniforms["sunPosition"]!.value as Vector3).copy(sun);
    this.night.value.set(night);
    this.fade.value = twilight(altitude);
    const glow = afterglow(altitude);
    this.glowColour.value.set(glow.colour);
    this.glowStrength.value = glow.strength;
    const anti = antitwilight(altitude);
    this.antiStrength.value = anti.strength;
    this.shadowRise.value = anti.shadow;
    this.antiLight.value = anti.light;
  }

  /**
   * A hazier, paler sky in the cold (0 to 1, Season.cold): more turbid air, less of the deep blue, more cloud. The
   * summer sky at 0.
   */
  setHaze(cold: number): void {
    const uniforms = this.material.uniforms;
    uniforms["turbidity"]!.value = 3 + 5 * cold;
    uniforms["rayleigh"]!.value = 1.2 - 0.5 * cold;
    uniforms["cloudCoverage"]!.value = 0.35 + 0.3 * cold;
  }

  /** The sun the sky is lit by, as a unit vector towards it in the model's axes (Z up). */
  get sun(): { x: number; y: number; z: number } {
    const sun = this.material.uniforms["sunPosition"]!.value as Vector3;
    return { x: sun.x, y: -sun.z, z: sun.y };
  }

  /** How far the sky has faded to the flat twilight colours, 0 to 1. */
  get fading(): number {
    return this.fade.value;
  }

  /** Keeps the sky round the camera, so it is always at the same, far distance. */
  follow(position: Vector3): void {
    this.mesh.position.copy(position);
    this.mesh.updateMatrixWorld();
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
