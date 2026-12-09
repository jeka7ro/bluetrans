import React, { useState, useEffect, useRef, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { MapPin } from 'lucide-react';
import { formatCountryBadge } from '../data/mockData';

export interface GoogleMapsPlaceSuggestion {
  id: string;
  city: string;
  countryCode: string;
  fullAddress: string;
  hubName: string;
  highwayExit: string;
  lat: number;
  lng: number;
}

export const EUROPEAN_LOGISTICS_PLACES: GoogleMapsPlaceSuggestion[] = [
  {
    id: 'ro-oradea-1',
    city: 'Oradea',
    countryCode: 'RO',
    fullAddress: 'Calea Borșului 45, 410605 Oradea, România',
    hubName: 'Baza Logistică Frigo Blue Trans Spedition',
    highwayExit: 'A3 / DN1 · Punct Trecere Borș II',
    lat: 47.0722,
    lng: 21.8831,
  },
  {
    id: 'ro-cluj-1',
    city: 'Cluj-Napoca',
    countryCode: 'RO',
    fullAddress: 'Str. Bulevardul Muncii 18, 400641 Cluj-Napoca, România',
    hubName: 'Parc Industrial Tetarom III · Depozit Frigo',
    highwayExit: 'A3 Transilvania / E60',
    lat: 46.7884,
    lng: 23.6558,
  },
  {
    id: 'ro-timisoara-1',
    city: 'Timișoara',
    countryCode: 'RO',
    fullAddress: 'Calea Șagului 201, 300516 Timișoara, România',
    hubName: 'CTPark Timișoara South · Hub Logistic',
    highwayExit: 'A1 / E70 Giarmata',
    lat: 45.7125,
    lng: 21.1984,
  },
  {
    id: 'ro-arad-1',
    city: 'Arad',
    countryCode: 'RO',
    fullAddress: 'Zona Industrială Vest, Str. III Nr. 8, 310491 Arad, România',
    hubName: 'Terminal Cross-Dock Nădlac / Arad Vest',
    highwayExit: 'A1 · Punct Trecere Nădlac II',
    lat: 46.1951,
    lng: 21.268,
  },
  {
    id: 'ro-bucuresti-1',
    city: 'București',
    countryCode: 'RO',
    fullAddress: 'Autostrada București-Pitești Km 23, 087015 Bolintin-Deal, România',
    hubName: 'CTPark Bucharest West · Depozit Frigo Z1/Z2',
    highwayExit: 'A1 Km 23 / Centura A0',
    lat: 44.442,
    lng: 25.829,
  },
  {
    id: 'hu-szolnok-1',
    city: 'Szolnok',
    countryCode: 'HU',
    fullAddress: 'Piroskai út 12, 5000 Szolnok, Ungaria',
    hubName: 'MeatPack Hungary & Frigo Logistics Park',
    highwayExit: 'M4 / E60 Szolnok-Észak',
    lat: 47.1753,
    lng: 20.1812,
  },
  {
    id: 'hu-budapesta-1',
    city: 'Budapesta',
    countryCode: 'HU',
    fullAddress: 'BILK Logisztikai Központ, Európa u. 6, 1239 Budapest, Ungaria',
    hubName: 'Budapest Intermodal Logistics Center (BILK)',
    highwayExit: 'M0 / M1 / M5 Soroksár',
    lat: 47.3894,
    lng: 19.1242,
  },
  {
    id: 'at-viena-1',
    city: 'Viena',
    countryCode: 'AT',
    fullAddress: 'IZ NÖ-Süd Straße 14, 2355 Wiener Neudorf, Austria',
    hubName: 'Agrana & REWE Frigo Terminal Viena Sud',
    highwayExit: 'A2 / S1 Knoten Vösendorf',
    lat: 48.0845,
    lng: 16.3218,
  },
  {
    id: 'at-suben-1',
    city: 'Suben',
    countryCode: 'AT',
    fullAddress: 'Suben 85, 4975 Suben, Austria',
    hubName: 'Autohof & Cross-Dock Terminal Suben (AT/DE)',
    highwayExit: 'A8 Innkreis Autobahn · Exit 1',
    lat: 48.4041,
    lng: 13.4315,
  },
  {
    id: 'de-munchen-1',
    city: 'München',
    countryCode: 'DE',
    fullAddress: 'Am Moosfeld 11, 81829 München, Germania',
    hubName: 'Frischezentrum & Nagel-Group Frigo München',
    highwayExit: 'A99 / A94 München-Riem',
    lat: 48.1351,
    lng: 11.6682,
  },
  {
    id: 'de-stuttgart-1',
    city: 'Stuttgart',
    countryCode: 'DE',
    fullAddress: 'Kornwestheimer Str. 44, 70825 Korntal-Münchingen (Stuttgart), Germania',
    hubName: 'GVZ Region Stuttgart · Terminal Refrigerate',
    highwayExit: 'A81 Exit 17 Stuttgart-Zuffenhausen',
    lat: 48.8354,
    lng: 9.1422,
  },
  {
    id: 'de-frankfurt-1',
    city: 'Frankfurt',
    countryCode: 'DE',
    fullAddress: 'CargoCity Süd, Gebäude 537, 60549 Frankfurt am Main, Germania',
    hubName: 'Nagel-Group Cross-Dock Frigo Frankfurt-Süd',
    highwayExit: 'A3 / A5 Frankfurter Kreuz',
    lat: 50.0265,
    lng: 8.5431,
  },
  {
    id: 'de-koln-1',
    city: 'Köln',
    countryCode: 'DE',
    fullAddress: 'Am Eifeltor 5, 50997 Köln, Germania',
    hubName: 'DUSS & Frigo Hub Köln-Eifeltor',
    highwayExit: 'A4 Exit 11b Köln-Klettenberg',
    lat: 50.8924,
    lng: 6.9128,
  },
  {
    id: 'de-hamburg-1',
    city: 'Hamburg',
    countryCode: 'DE',
    fullAddress: 'Alternwerder Hauptdeich 7, 21129 Hamburg, Germania',
    hubName: 'Hafen Hamburg · Kühlhaus & Container Terminal',
    highwayExit: 'A7 Exit 30 Hamburg-Waltershof',
    lat: 53.5211,
    lng: 9.9142,
  },
  {
    id: 'nl-rotterdam-1',
    city: 'Rotterdam',
    countryCode: 'NL',
    fullAddress: 'Waalhaven Oostzijde 85, 3087 BM Rotterdam, Olanda',
    hubName: 'Unilever & Cool Port Rotterdam Frigo Terminal',
    highwayExit: 'A15 Exit 19a Rotterdam-Waalhaven',
    lat: 51.8842,
    lng: 4.4321,
  },
  {
    id: 'nl-almere-1',
    city: 'Almere',
    countryCode: 'NL',
    fullAddress: 'Damsluisweg 42, 1332 ED Almere, Olanda',
    hubName: 'Bakker Logistiek Cold Store Almere',
    highwayExit: 'A6 Exit 6 Almere-Buiten',
    lat: 52.3982,
    lng: 5.2741,
  },
  {
    id: 'nl-venlo-1',
    city: 'Venlo',
    countryCode: 'NL',
    fullAddress: 'Venlo Trade Port, Columbusweg 30, 5928 LA Venlo, Olanda',
    hubName: 'Fresh Park Venlo · Hub Horticol & Frigo',
    highwayExit: 'A67 / A73 Zaarderheiken',
    lat: 51.3912,
    lng: 6.1245,
  },
  {
    id: 'se-stockholm-1',
    city: 'Stockholm',
    countryCode: 'SE',
    fullAddress: 'Grossistvägen 10, 120 44 Årsta (Stockholm), Suedia',
    hubName: 'Årsta Partihallar · Arla & ICA Frigo Hub',
    highwayExit: 'E4 / E20 Årstaberg',
    lat: 59.2945,
    lng: 18.0312,
  },
  {
    id: 'se-goteborg-1',
    city: 'Göteborg',
    countryCode: 'SE',
    fullAddress: 'Ytterhamnsmotet 4, 418 78 Göteborg, Suedia',
    hubName: 'Port of Gothenburg · Nordic Cold Chain Terminal',
    highwayExit: 'E6 / Rv155 Arendal',
    lat: 57.6952,
    lng: 11.8324,
  },
  {
    id: 'be-bruxelles-1',
    city: 'Bruxelles',
    countryCode: 'BE',
    fullAddress: 'Werkhuizenkaai 22, 1000 Bruxelles, Belgia',
    hubName: 'Mabru · European Fresh Center Brussels',
    highwayExit: 'R0 / A12 Bruxelles-Nord',
    lat: 50.8732,
    lng: 4.3612,
  },
];

// Doar Europa (rutele camioanelor): casetă geografică + coduri de țară europene
const EUROPE_BBOX = '-11,34,45,72';
const EUROPE_COUNTRY_CODES = new Set([
  'AL','AD','AT','BY','BE','BA','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IS','IE','IT','XK','LV','LI',
  'LT','LU','MT','MD','MC','ME','NL','MK','NO','PL','PT','RO','RU','SM','RS','SK','SI','ES','SE','CH','TR','UA','GB','VA',
]);

export function normalizePlaceKey(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/ł/g, 'l')
    .replace(/ø/g, 'o')
    .replace(/đ/g, 'd')
    .trim();
}

const LEARNED_PLACES_STORAGE_KEY = 'bluetrans_learned_places_v1';

const LEARNED_PLACE_COORDS = new Map<string, [number, number]>(
  EUROPEAN_LOGISTICS_PLACES.flatMap((p) => {
    const coords: [number, number] = [p.lat, p.lng];
    return [
      [normalizePlaceKey(p.city), coords],
      [normalizePlaceKey(p.fullAddress), coords],
    ];
  })
);

if (typeof window !== 'undefined') {
  try {
    const raw = window.localStorage.getItem(LEARNED_PLACES_STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
          if (
            Array.isArray(v) &&
            v.length === 2 &&
            typeof v[0] === 'number' &&
            typeof v[1] === 'number' &&
            Number.isFinite(v[0]) &&
            Number.isFinite(v[1])
          ) {
            LEARNED_PLACE_COORDS.set(k, [v[0], v[1]]);
          }
        }
      }
    }
  } catch {
    // ignore storage read errors
  }
}

export function registerLearnedPlaceCoords(place: {
  city: string;
  fullAddress?: string;
  lat: number;
  lng: number;
}): void {
  if (!Number.isFinite(place.lat) || !Number.isFinite(place.lng)) return;
  const coords: [number, number] = [place.lat, place.lng];
  const cityKey = normalizePlaceKey(place.city);
  if (cityKey) LEARNED_PLACE_COORDS.set(cityKey, coords);
  if (place.fullAddress) {
    const addrKey = normalizePlaceKey(place.fullAddress);
    if (addrKey) LEARNED_PLACE_COORDS.set(addrKey, coords);
    const shortSeg = normalizePlaceKey(place.fullAddress.split(',')[0] || '');
    if (shortSeg) LEARNED_PLACE_COORDS.set(shortSeg, coords);
  }
  if (typeof window !== 'undefined') {
    try {
      const persistedObj: Record<string, [number, number]> = {};
      for (const [k, v] of LEARNED_PLACE_COORDS.entries()) {
        persistedObj[k] = v;
      }
      window.localStorage.setItem(
        LEARNED_PLACES_STORAGE_KEY,
        JSON.stringify(persistedObj)
      );
    } catch {
      // ignore storage quota errors
    }
  }
}

export function lookupLearnedPlaceCoords(rawText: string): [number, number] | null {
  const q = normalizePlaceKey(rawText);
  if (!q) return null;
  const direct = LEARNED_PLACE_COORDS.get(q);
  if (direct) return direct;
  const firstSegment = normalizePlaceKey(rawText.split(/[,(]/)[0] || '');
  if (firstSegment && LEARNED_PLACE_COORDS.has(firstSegment)) {
    return LEARNED_PLACE_COORDS.get(firstSegment)!;
  }
  return null;
}

interface GoogleMapsAddressInputProps {
  label?: string;
  value: string;
  onChange: (newValue: string) => void;
  onSelectPlace?: (place: GoogleMapsPlaceSuggestion) => void;
  placeholder?: string;
  inputName?: string;
  inputTestId?: string;
  useFullAddress?: boolean;
  preferFullAddressOnly?: boolean;
  required?: boolean;
  className?: string;
}

export const GoogleMapsAddressInput: React.FC<GoogleMapsAddressInputProps> = ({
  label,
  value,
  onChange,
  onSelectPlace,
  placeholder = '',
  inputName,
  inputTestId,
  useFullAddress = false,
  preferFullAddressOnly = false,
  required = false,
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [remoteSuggestions, setRemoteSuggestions] = useState<GoogleMapsPlaceSuggestion[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputWrapRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [dropdownBox, setDropdownBox] = useState<{ left: number; top: number; width: number } | null>(null);

  useEffect(() => {
    if (value.trim().length >= 2) return;
    setRemoteSuggestions([]);
  }, [value]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        !(dropdownRef.current && dropdownRef.current.contains(target))
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const query = value.trim().toLowerCase();
  const normalizedQuery = normalizePlaceKey(query);

  // Lista de sugestii se afișează doar după >= 2 caractere tastate (niciodată la click pe câmp gol)
  useLayoutEffect(() => {
    if (!isOpen || query.length < 2) return;
    const update = () => {
      const el = inputWrapRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const width = Math.min(Math.max(r.width, 400), window.innerWidth - 16);
      const left = Math.min(Math.max(8, r.left), window.innerWidth - width - 8);
      const top = Math.min(r.bottom + 4, Math.max(8, window.innerHeight - 280));
      setDropdownBox({ left, top, width });
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [isOpen, query]);

  const startsAnyWord = (text: string, q: string) =>
    normalizePlaceKey(text)
      .split(/[\s,.\-()/]+/)
      .some((word) => word.startsWith(q));

  const localMatches =
    normalizedQuery.length < 2
      ? []
      : EUROPEAN_LOGISTICS_PLACES.filter(
          (p) =>
            startsAnyWord(p.city, normalizedQuery) ||
            startsAnyWord(p.fullAddress, normalizedQuery) ||
            normalizePlaceKey(p.countryCode) === normalizedQuery
        )
          .sort((a, b) => {
            const aCity = normalizePlaceKey(a.city).startsWith(normalizedQuery) ? 0 : 1;
            const bCity = normalizePlaceKey(b.city).startsWith(normalizedQuery) ? 0 : 1;
            return aCity - bCity;
          })
          .slice(0, 5);

  // Live Geocoding fallback via Photon API for any arbitrary street/address in Europe
  useEffect(() => {
    if (query.length < 3) {
      setRemoteSuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `https://photon.komoot.io/api/?q=${encodeURIComponent(value)}&limit=5&bbox=${EUROPE_BBOX}`
        );
        if (!res.ok) return;
        const data = await res.json();
        if (!Array.isArray(data?.features)) return;

        const mapped: GoogleMapsPlaceSuggestion[] = data.features
          .filter((f: any) =>
            EUROPE_COUNTRY_CODES.has(String(f?.properties?.countrycode || '').toUpperCase())
          )
          .slice(0, 4)
          .map(
          (f: any, idx: number) => {
            const props = f.properties || {};
            const coords = f.geometry?.coordinates || [16.37, 48.2];
            const city =
              props.city || props.town || props.name || props.state || value;
            const countryCode = (props.countrycode || 'EU').toUpperCase();
            const street = props.street
              ? `${props.street}${props.housenumber ? ' ' + props.housenumber : ''}, `
              : '';
            const postcode = props.postcode ? `${props.postcode} ` : '';
            const fullAddress = `${street}${postcode}${city}, ${props.country || countryCode}`;
            return {
              id: `photon-${idx}-${city}`,
              city,
              countryCode,
              fullAddress,
              hubName: props.name || city,
              highwayExit: '',
              lat: coords[1],
              lng: coords[0],
            };
          }
        );
        mapped.forEach((m) => registerLearnedPlaceCoords(m));
        setRemoteSuggestions(mapped);
      } catch {
        // Offline or network blocked: localMatches still work 100%
      }
    }, 260);

    return () => clearTimeout(timer);
  }, [value, query]);

  const combinedSuggestions =
    query.length < 2
      ? []
      : [
          ...localMatches,
          ...remoteSuggestions.filter(
            (r) =>
              !localMatches.some(
                (l) => l.city.toLowerCase() === r.city.toLowerCase()
              )
          ),
        ].slice(0, 5);

  return (
    <div ref={containerRef} className={`relative min-w-0 w-full ${className}`}>
      {label && (
        <label className="block font-bold text-white/80 text-xs leading-snug mb-1.5">
          {label}
        </label>
      )}

      <div className="relative flex items-center" ref={inputWrapRef}>
        <span
          className="absolute left-2.5 z-10 pointer-events-none flex items-center justify-center w-5 h-5 rounded-full"
          style={{ backgroundColor: 'rgba(234, 67, 53, 0.14)' }}
        >
          <MapPin className="w-3.5 h-3.5" style={{ color: '#EA4335' }} />
        </span>

        <input
          type="text"
          name={inputName}
          data-testid={inputTestId}
          required={required}
          value={value}
          onFocus={() => {
            if (value.trim().length >= 2) setIsOpen(true);
          }}
          onChange={(e) => {
            const nextVal = e.target.value;
            const isFocused = document.activeElement === e.currentTarget;
            onChange(nextVal);
            setIsOpen(isFocused && nextVal.trim().length >= 2);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && isOpen) {
              e.stopPropagation();
              setIsOpen(false);
            }
          }}
          placeholder={placeholder}
          className="w-full min-w-0 tahoe-card-inner rounded-full pl-9 pr-3.5 py-2 text-xs text-white font-semibold border border-white/15 focus:outline-none focus:border-[#0A84FF]"
        />
      </div>

      {/* Autocomplete Suggestions Dropdown (doar la >= 2 caractere, 2 linii curate, fără scrollbar) */}
      {isOpen && query.length >= 2 && combinedSuggestions.length > 0 && dropdownBox &&
        createPortal(
        <div
          ref={dropdownRef}
          data-testid="google-maps-suggestions"
          className="tahoe-glass-elevated rounded-2xl shadow-2xl overflow-hidden"
          style={{
            position: 'fixed',
            left: dropdownBox.left,
            top: dropdownBox.top,
            width: dropdownBox.width,
            zIndex: 10050,
            margin: 0,
          }}
        >
          <div className="divide-y divide-[var(--ui-separator)]">
            {combinedSuggestions.map((place) => (
              <button
                key={place.id}
                type="button"
                onClick={() => {
                  registerLearnedPlaceCoords(place);
                  const nextVal = preferFullAddressOnly
                    ? place.fullAddress
                    : useFullAddress
                      ? `${place.city} (${place.fullAddress})`
                      : place.city;
                  onChange(nextVal);
                  if (onSelectPlace) {
                    onSelectPlace(place);
                  }
                  setIsOpen(false);
                }}
                className="w-full text-left px-3 py-2 hover:bg-[var(--ui-row-hover)] transition flex items-center gap-2.5 cursor-pointer"
              >
                <span
                  className="px-1.5 py-0.5 rounded-md text-[10px] font-bold shrink-0 border"
                  style={{
                    backgroundColor: 'var(--ui-surface-subtle)',
                    borderColor: 'var(--ui-separator)',
                    color: 'var(--ui-label-secondary)',
                  }}
                >
                  {formatCountryBadge(place.countryCode)}
                </span>
                <div className="min-w-0 flex-1">
                  <div
                    className="text-xs font-bold truncate"
                    style={{ color: 'var(--ui-label)' }}
                  >
                    {place.city}
                  </div>
                  <div
                    className="text-[11px] truncate"
                    style={{ color: 'var(--ui-label-secondary)' }}
                  >
                    {place.fullAddress}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
