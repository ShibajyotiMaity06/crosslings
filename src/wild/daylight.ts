import fit from './sky-fit.json'

// Hošek & Wilkie RGB sky dome. The reference data contains two ground
// albedos and ten integer turbidity levels per primary. Each cell has six
// Bernstein control points for each of the nine parameters and radiance.
// See public/wild/SKY-LICENSE.txt for redistribution terms.
export function skyFit(elevation: number, turbidity: number, albedo: number) {
  const e = Math.cbrt(Math.min(1, Math.max(0, (elevation * 2) / Math.PI)))
  const t = Math.min(10, Math.max(1, turbidity)) - 1,
    lo = Math.min(8, Math.floor(t)),
    f = t - lo
  const a = Math.min(1, Math.max(0, albedo))
  const binomial = [1, 5, 10, 10, 5, 1]
  const weights = binomial.map((v, i) => v * e ** i * (1 - e) ** (5 - i))
  const result = new Float32Array(30)
  for (let c = 0; c < 3; c++) {
    for (let j = 0; j < 10; j++) {
      const width = j === 9 ? 1 : 9
      const samples = fit[c * 2 + Number(j === 9)]
      let value = 0
      for (let k = 0; k < 6; k++) {
        const offset = width * (lo * 6 + k) + (j % 9)
        const next = width * 6
        const dark = (1 - f) * samples[offset] + f * samples[offset + next]
        const white = (1 - f) * samples[offset + 10 * next] + f * samples[offset + 11 * next]
        value += weights[k] * (dark * (1 - a) + white * a)
      }
      result[j * 3 + c] = value
    }
  }
  return result
}

export const daylightGLSL = `
uniform vec3 fit[10];
vec3 hosekWilkie(float cosineZenith,float mu){
 float z=max(.001,cosineZenith);
 float gamma=acos(clamp(mu,-1.,1.));
 vec3 g=fit[8];
 vec3 chi=(1.+mu*mu)/pow(max(vec3(.00001),1.+g*g-2.*g*mu),vec3(1.5));
 vec3 horizon=1.+fit[0]*exp(fit[1]/(z+.01));
 vec3 scattering=fit[2]+fit[3]*exp(fit[4]*gamma)+fit[5]*mu*mu+fit[6]*chi+fit[7]*sqrt(z);
 return max(vec3(0.),fit[9]*horizon*scattering);
}
`
