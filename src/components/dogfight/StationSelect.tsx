import { useMemo } from "react";
import { GALAXY_COPY } from "@/lib/galaxyFlight";
import { selectableCountries } from "@/lib/countryOptions";
import { countryName } from "@/lib/siteTranslate";

/** Every open country's station in one list, so a pilot can deploy to any of them. */
export default function StationSelect({ value, onPick, disabled, testId = "station-any", preferred }: { value: string; onPick: (code: string) => void; disabled?: boolean; testId?: string; preferred?: string | null }) {
  const countries = useMemo(() => selectableCountries().sort((a, b) => Number(b.code === preferred) - Number(a.code === preferred)), [preferred]);
  return <label className="mt-2 block text-[10px] font-bold tracking-widest text-foreground">
    <span className="lobby-holo">{GALAXY_COPY.anyCountry}</span>
    <select data-testid={testId} disabled={disabled} value={countries.some(country => country.code === value) ? value : ""} onChange={event => { if (event.target.value) onPick(event.target.value); }}
      className="notranslate mt-1 block min-h-11 w-full rounded-md border border-primary/60 bg-background px-2 text-sm font-semibold text-foreground" translate="no">
      <option value="">--</option>
      {countries.map(country => <option key={country.code} value={country.code}>{country.flag} {countryName(country.code, country.name)}</option>)}
    </select>
  </label>;
}
