-- Six real UNESCO World Heritage Sites, so Discover is not empty on day one.
-- Each links to its UNESCO page. They stay unverified until someone checks them.
-- Safe to run again: a name that exists is skipped.
insert into public.listings (category_slug, name, description, region_slug, district, latitude, longitude, source, source_url, status)
select v.category_slug, v.name, v.description, v.region_slug, v.district, v.latitude, v.longitude, 'team', v.source_url, 'published'
from (values
  ('history-culture', 'Kondoa Rock-Art Sites', 'Painted rock shelters on the slopes above the Great Rift Valley, with images made over many centuries. A UNESCO World Heritage Site. Visits are arranged with a local guide.', 'dodoma', 'Kondoa', null::float8, null::float8, 'https://whc.unesco.org/en/list/1183'),
  ('history-culture', 'Ruins of Kilwa Kisiwani and Songo Mnara', 'The remains of two island trading ports that linked the Swahili coast with Arabia, India and China. A UNESCO World Heritage Site, reached by boat from the mainland.', 'lindi', 'Kilwa', null, null, 'https://whc.unesco.org/en/list/144'),
  ('mountains-nature', 'Kilimanjaro National Park', 'Home of Kilimanjaro, the highest mountain in Africa at 5,895 metres. A UNESCO World Heritage Site with several climbing routes. Climbs need a park permit and a licensed guide.', 'kilimanjaro', 'Moshi', -3.0674, 37.3556, 'https://whc.unesco.org/en/list/403'),
  ('parks-wildlife', 'Ngorongoro Conservation Area', 'A huge volcanic crater with dense wildlife on its floor, in highlands shared with Maasai herders. A UNESCO World Heritage Site that also protects early human fossil sites.', 'arusha', 'Ngorongoro', -3.1740, 35.5636, 'https://whc.unesco.org/en/list/39'),
  ('history-culture', 'Stone Town of Zanzibar', 'The old quarter of Zanzibar City: narrow lanes, carved doors and coral stone houses shaped by Swahili, Arab, Indian and European influences. A UNESCO World Heritage Site.', 'mjini-magharibi', 'Mjini', -6.1622, 39.1890, 'https://whc.unesco.org/en/list/173'),
  ('parks-wildlife', 'Serengeti National Park', 'Vast plains known for the yearly migration of wildebeest, zebra and gazelle, followed by their predators. A UNESCO World Heritage Site and one of the best known parks in Africa.', 'mara', 'Serengeti', -2.3333, 34.8333, 'https://whc.unesco.org/en/list/156')
) as v(category_slug, name, description, region_slug, district, latitude, longitude, source_url)
where not exists (select 1 from public.listings l where l.name = v.name);
