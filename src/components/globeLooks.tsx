import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import GalaxyReel from "@/components/GalaxyReel";
import { HoloSphere, R } from "@/components/HoloGlobe";
import CityLights, { Atmosphere, US_GLOW_HUBS, WORLD_GLOW_HUBS } from "@/components/CityLights";
import { usePersonalGlobe } from "@/lib/userTheme";
import { COUNTRY_LATLNG } from "@/components/GlobePicker";
import { isBlockedCountry } from "@/lib/restrictedCountries";

/**
 * Alternative treatments for the DTT globe, rendered with the real components
 * so the owner can compare them side by side before choosing one.
 */
export type GlobeLook = "asis" | "solid" | "holo" | "glass" | "core" | "photo";

const SPECS = Object.entries(COUNTRY_LATLNG)
  .filter(([code]) => !isBlockedCountry(code))
  .map(([, [lat, lng]]) => ({ lat, lng, people: 4 }))
  .concat(US_GLOW_HUBS).concat(WORLD_GLOW_HUBS);

const useTone = () => {
  const { tone } = usePersonalGlobe();
  return useMemo(
    () => new THREE.Color(tone ?? getComputedStyle(document.documentElement).getPropertyValue("--globe-tone").trim() ?? "#ff4da6"),
    [tone],
  );
};

const Spin = ({ speed, yaw = 0, children }: { speed: number; yaw?: number; children: React.ReactNode }) => {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, rawDelta) => {
    if (ref.current) ref.current.rotation.y += Math.min(rawDelta, 0.05) * speed;
  });
  return <group ref={ref} rotation={[0.3, yaw, 0]}>{children}</group>;
};

/** Continents filled solid in the brand pink, oceans left near-black. */
const SolidPlanet = () => {
  const tone = useTone();
  const material = useMemo(() => {
    const day = new THREE.TextureLoader().load("/textures/earth_atmos_2048.jpg");
    day.colorSpace = THREE.SRGBColorSpace;
    day.anisotropy = 4;
    return new THREE.ShaderMaterial({
      uniforms: { dayMap: { value: day }, uTone: { value: new THREE.Color() } },
      vertexShader: `
        varying vec2 vUv; varying vec3 vN; varying vec3 vView;
        void main(){
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(position,1.0);
          vN = normalize(normalMatrix * normal);
          vView = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform sampler2D dayMap; uniform vec3 uTone;
        varying vec2 vUv; varying vec3 vN; varying vec3 vView;
        void main(){
          vec3 day = texture2D(dayMap, vUv).rgb;
          float l = dot(day, vec3(0.333));
          float land = smoothstep(0.045, 0.145, l);
          vec3 col = mix(vec3(0.02, 0.00, 0.02), uTone * 1.30, land);
          float edge = smoothstep(0.04, 0.09, land) * (1.0 - smoothstep(0.09, 0.20, land));
          col += uTone * edge * 1.8;
          float fres = pow(1.0 - max(dot(normalize(vN), normalize(vView)), 0.0), 3.0);
          col += uTone * fres * 1.1;
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`,
    });
  }, []);
  material.uniforms.uTone.value.copy(tone);
  return (
    <mesh material={material}>
      <sphereGeometry args={[R * 0.995, 96, 96]} />
    </mesh>
  );
};

/** Hologram treatment: horizontal scan lines plus a bright band sweeping up and down. */
const ScanBand = () => {
  const tone = useTone();
  const mat = useRef<THREE.ShaderMaterial>(null);
  useFrame(({ clock }) => { if (mat.current) mat.current.uniforms.uTime.value = clock.elapsedTime; });
  return (
    <mesh scale={1.012}>
      <sphereGeometry args={[R, 64, 64]} />
      <shaderMaterial
        ref={mat}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        uniforms={{ uTime: { value: 0 }, uTone: { value: tone } }}
        vertexShader={`varying vec3 vP; varying vec3 vN; void main(){ vP = normalize(position); vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`}
        fragmentShader={`
          uniform float uTime; uniform vec3 uTone;
          varying vec3 vP; varying vec3 vN;
          void main(){
            float lat = vP.y;
            float f = fract(lat * 7.0);
            float lines = smoothstep(0.05, 0.0, min(f, 1.0 - f));
            float sweep = sin(uTime * 0.5) * 0.95;
            float band = exp(-pow((lat - sweep) * 6.0, 2.0));
            float rim = pow(1.0 - max(dot(normalize(vN), vec3(0.0,0.0,1.0)), 0.0), 2.5);
            float a = lines * 0.20 + band * 0.85 + rim * 0.25;
            gl_FragColor = vec4(uTone * (0.7 + band * 1.3), a);
          }`}
      />
    </mesh>
  );
};

/** Glass orb: a bright fresnel rim wrapped around the wireframe. */
const GlassShell = () => {
  const tone = useTone();
  return (
    <mesh scale={1.035}>
      <sphereGeometry args={[R, 64, 64]} />
      <shaderMaterial
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        uniforms={{ uTone: { value: tone } }}
        vertexShader={`varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`}
        fragmentShader={`
          uniform vec3 uTone; varying vec3 vN;
          void main(){
            float f = pow(1.0 - max(dot(normalize(vN), vec3(0.0,0.0,1.0)), 0.0), 3.0);
            gl_FragColor = vec4(uTone * 1.7, f * 1.25);
          }`}
      />
    </mesh>
  );
};

/** Neon core: a pulsing sun glowing from inside the wireframe. */
const NeonCore = () => {
  const tone = useTone();
  const mat = useRef<THREE.ShaderMaterial>(null);
  useFrame(({ clock }) => { if (mat.current) mat.current.uniforms.uTime.value = clock.elapsedTime; });
  return (
    <mesh scale={0.9}>
      <sphereGeometry args={[R, 48, 48]} />
      <shaderMaterial
        ref={mat}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        uniforms={{ uTime: { value: 0 }, uTone: { value: tone } }}
        vertexShader={`varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`}
        fragmentShader={`
          uniform float uTime; uniform vec3 uTone; varying vec3 vN;
          void main(){
            float f = pow(max(dot(normalize(vN), vec3(0.0,0.0,1.0)), 0.0), 1.3);
            float p = 0.60 + 0.40 * sin(uTime * 1.5);
            gl_FragColor = vec4(uTone * 2.4, f * 1.15 * p);
          }`}
      />
    </mesh>
  );
};

const surfaceFor = (look: GlobeLook) => {
  switch (look) {
    case "solid": return <SolidPlanet />;
    case "holo": return <><HoloSphere style="brand" /><ScanBand /></>;
    case "glass": return <><HoloSphere style="brand" /><GlassShell /></>;
    case "core": return <><HoloSphere style="brand" oceanOpacity={0.22} /><NeonCore /></>;
    case "photo": return <HoloSphere style="earth" toneAmount={0.85} />;
    default: return <HoloSphere style="brand" />;
  }
};

/** One globe, one look, on the shared pink galaxy backdrop. */
export const GlobeStage = ({ look, size = 190, speed = 0.22, yaw = 0 }: { look: GlobeLook; size?: number; speed?: number; yaw?: number }) => {
  const withLights = look !== "solid" && look !== "photo";
  return (
    <span className="relative inline-block shrink-0 pointer-events-none" style={{ width: size, height: size }} aria-hidden>
      <GalaxyReel className="rounded-full" />
      <Canvas frameloop="always" camera={{ position: [0, 0, 3.2], fov: 40 }} dpr={[1, 2]} gl={{ antialias: true, alpha: true }}>
        <Spin speed={speed} yaw={yaw}>
          {surfaceFor(look)}
          {withLights && <CityLights countries={SPECS} density={0.6} scale={size / 140} dotScale={0.6} glintBoost={1.8} />}
        </Spin>
        <Atmosphere />
      </Canvas>
    </span>
  );
};

export default GlobeStage;
