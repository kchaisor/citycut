declare module "jsthermalcomfort/lib/esm/models/utci.js" {
  export function utci(tdb: number, tr: number, v: number, rh: number, units?: "SI" | "IP", returnStressCategory?: false, limitInputs?: boolean): { utci: number };
}

declare module "jsthermalcomfort/lib/esm/models/solar_gain.js" {
  export function solar_gain(
    solAltitude: number,
    sharp: number,
    solRadiationDir: number,
    solTransmittance: number,
    fSvv: number,
    fBes: number,
    asw?: number,
    posture?: "sitting" | "standing" | "supine",
    floorReflectance?: number,
  ): { erf: number; delta_mrt: number };
}
