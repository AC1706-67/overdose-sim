-- Overdose SIM (Street Impact Meter): seed data
--
-- Safe to run more than once. Lives at supabase/seed.sql in the repo.
--
-- ZIP codes: the 29 standard delivery ZIPs in El Paso County, Texas, plus
-- Fabens and Tornillo, which USPS lists as PO-box ZIPs but are real towns.
-- Labels are the plain names people use, not USPS city names.
--
-- Areas: DRAFT. These are starter neighborhood names so the pick list is
-- not empty on day one. Someone local must check them before launch. Add,
-- rename or set active = false from the Supabase dashboard; the app only
-- shows active rows. Keep each name short; it has to fit on a phone button.

insert into public.zip_codes (zip, label) values
  ('79901', 'Downtown'),
  ('79902', 'Kern / Sunset Heights'),
  ('79903', 'Five Points'),
  ('79904', 'Northeast (Dyer)'),
  ('79905', 'Chamizal'),
  ('79906', 'Fort Bliss (south)'),
  ('79907', 'Ysleta'),
  ('79908', 'Fort Bliss (east)'),
  ('79910', 'Fort Bliss (post)'),
  ('79911', 'Northwest'),
  ('79912', 'West Side'),
  ('79915', 'Lower Valley'),
  ('79916', 'Fort Bliss (main)'),
  ('79918', 'Fort Bliss (north)'),
  ('79922', 'Upper Valley (south)'),
  ('79924', 'Northeast'),
  ('79925', 'Cielo Vista / Airport'),
  ('79927', 'Socorro'),
  ('79928', 'Horizon City'),
  ('79930', 'Central'),
  ('79932', 'Upper Valley'),
  ('79934', 'Northeast (far)'),
  ('79935', 'Vista Hills'),
  ('79936', 'East Side'),
  ('79938', 'Far East'),
  ('79821', 'Anthony / Vinton'),
  ('79835', 'Canutillo'),
  ('79836', 'Clint'),
  ('79838', 'Fabens'),
  ('79849', 'San Elizario'),
  ('79853', 'Tornillo')
on conflict (zip) do update set label = excluded.label;

-- Starter neighborhoods. DRAFT: check locally.
insert into public.areas (zip, name) values
  ('79901', 'Segundo Barrio'),
  ('79901', 'Chihuahuita'),
  ('79901', 'Downtown core'),
  ('79901', 'Union Plaza'),
  ('79902', 'Kern Place'),
  ('79902', 'Sunset Heights'),
  ('79902', 'UTEP'),
  ('79903', 'Five Points'),
  ('79903', 'Manhattan Heights'),
  ('79903', 'Government Hill'),
  ('79904', 'Logan Heights'),
  ('79904', 'Dyer corridor'),
  ('79905', 'Chamizal'),
  ('79905', 'Delta'),
  ('79905', 'Barrio Alameda'),
  ('79907', 'Ysleta'),
  ('79907', 'Zaragoza corridor'),
  ('79912', 'Mesa Hills'),
  ('79912', 'Coronado'),
  ('79912', 'Mesa corridor'),
  ('79915', 'Lower Valley'),
  ('79915', 'Alameda corridor'),
  ('79924', 'Northeast'),
  ('79924', 'Dyer / Hondo Pass'),
  ('79925', 'Cielo Vista'),
  ('79925', 'Airport area'),
  ('79927', 'Socorro'),
  ('79927', 'Americas corridor'),
  ('79928', 'Horizon City'),
  ('79928', 'Eastlake'),
  ('79930', 'Austin Terrace'),
  ('79930', 'Copia / Montana'),
  ('79932', 'Upper Valley'),
  ('79932', 'Country Club'),
  ('79934', 'Painted Dunes'),
  ('79935', 'Vista Hills'),
  ('79936', 'Lee Trevino corridor'),
  ('79936', 'George Dieter corridor'),
  ('79936', 'Zaragoza / Montwood'),
  ('79938', 'Far East'),
  ('79938', 'Pebble Hills')
on conflict (zip, name) do nothing;
