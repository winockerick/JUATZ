-- Sections, categories and places. Safe to run again. No listings here.

insert into public.sections (slug, name, name_sw, blurb, keywords, sort) values
  ('discover', 'Discover', 'Gundua', 'Places worth the trip', 'tourist attraction tourism travel visit place destination experience utalii vivutio sehemu', 1),
  ('businesses', 'Businesses', 'Biashara', 'Shops, food and places to stay', 'business company shop duka kampuni', 2),
  ('opportunities', 'Opportunities', 'Fursa', 'Jobs, scholarships and tenders', 'opportunity fursa', 3),
  ('services', 'Services', 'Huduma', 'Skilled people near you', 'service professional freelancer fundi mtaalamu', 4),
  ('community', 'Community', 'Jamii', 'Events, guides and local stories', 'community local', 5)
on conflict (slug) do update set name = excluded.name, name_sw = excluded.name_sw, blurb = excluded.blurb, keywords = excluded.keywords, sort = excluded.sort;

insert into public.categories (section_slug, slug, name, keywords, sort) values
  ('discover', 'parks-wildlife', 'Parks & wildlife', 'national park safari game reserve animal hifadhi wanyama mbuga', 1),
  ('discover', 'beaches-islands', 'Beaches & islands', 'beach island snorkeling diving ufukwe pwani kisiwa bahari', 2),
  ('discover', 'history-culture', 'History & culture', 'museum historical heritage ruins makumbusho historia utamaduni', 3),
  ('discover', 'mountains-nature', 'Mountains & nature', 'mountain hiking climbing waterfall crater forest mlima maporomoko', 4),
  ('discover', 'tours', 'Tours & experiences', 'tour guide safari operator trip ziara', 5),
  ('businesses', 'hotels-stays', 'Hotels & stays', 'hotel lodge guest house guesthouse hostel accommodation resort apartment hoteli malazi nyumba wageni', 1),
  ('businesses', 'food-drink', 'Food & drink', 'restaurant cafe coffee bar food mgahawa chakula migahawa kahawa', 2),
  ('businesses', 'shops-markets', 'Shops & markets', 'market supermarket store clothes duka soko nguo', 3),
  ('businesses', 'health', 'Health', 'hospital clinic pharmacy doctor dentist hospitali duka la dawa daktari', 4),
  ('businesses', 'education', 'Schools & training', 'school college university course shule chuo mafunzo', 5),
  ('businesses', 'other-business', 'Other business', '', 99),
  ('opportunities', 'jobs', 'Jobs', 'job vacancy career employment hiring work kazi ajira nafasi', 1),
  ('opportunities', 'internships', 'Internships', 'internship intern attachment field mafunzo kwa vitendo', 2),
  ('opportunities', 'scholarships', 'Scholarships', 'scholarship study ufadhili masomo', 3),
  ('opportunities', 'tenders', 'Tenders', 'tender procurement contract zabuni', 4),
  ('opportunities', 'funding', 'Grants & funding', 'grant funding loan competition mkopo ruzuku mtaji', 5),
  ('services', 'car-repair', 'Car repair', 'mechanic garage towing tyre tire battery auto fundi magari gereji garaji', 1),
  ('services', 'home-repair', 'Home repair & building', 'plumber electrician carpenter painter mason builder cleaner bomba umeme seremala ujenzi usafi', 2),
  ('services', 'transport-rental', 'Transport & car rental', 'car rental hire taxi driver delivery bodaboda bajaji boat ferry usafiri kukodi gari', 3),
  ('services', 'design-media', 'Design, photo & media', 'graphic designer branding logo photographer videographer printing picha mbunifu', 4),
  ('services', 'tech', 'Computers & phones', 'phone repair computer laptop website developer software it simu kompyuta', 5),
  ('services', 'beauty', 'Beauty & hair', 'salon barber hair makeup spa nail saluni kinyozi nywele', 6),
  ('services', 'professional', 'Legal, tax & business', 'lawyer accountant advocate consultant tax notary wakili mhasibu', 7),
  ('services', 'events-services', 'Event services', 'wedding catering decoration mc dj venue tent harusi mapambo ukumbi', 8),
  ('services', 'other-service', 'Other service', '', 99),
  ('community', 'events', 'Events', 'event concert festival meetup tamasha tukio', 1),
  ('community', 'guides', 'Useful guides', 'guide how to information mwongozo', 2),
  ('community', 'stories', 'Local stories', 'story people hadithi', 3)
on conflict (slug) do update set section_slug = excluded.section_slug, name = excluded.name, keywords = excluded.keywords, sort = excluded.sort;

insert into public.regions (slug, name) values
  ('arusha','Arusha'),('dar-es-salaam','Dar es Salaam'),('dodoma','Dodoma'),('geita','Geita'),('iringa','Iringa'),('kagera','Kagera'),
  ('katavi','Katavi'),('kigoma','Kigoma'),('kilimanjaro','Kilimanjaro'),('lindi','Lindi'),('manyara','Manyara'),('mara','Mara'),
  ('mbeya','Mbeya'),('morogoro','Morogoro'),('mtwara','Mtwara'),('mwanza','Mwanza'),('njombe','Njombe'),('pwani','Pwani'),
  ('rukwa','Rukwa'),('ruvuma','Ruvuma'),('shinyanga','Shinyanga'),('simiyu','Simiyu'),('singida','Singida'),('songwe','Songwe'),
  ('tabora','Tabora'),('tanga','Tanga'),('kaskazini-unguja','Unguja North'),('kusini-unguja','Unguja South'),
  ('mjini-magharibi','Zanzibar City & West'),('kaskazini-pemba','Pemba North'),('kusini-pemba','Pemba South')
on conflict (slug) do update set name = excluded.name;

insert into public.place_names (name, region_slugs, is_region)
select btrim(public.plain(name)), array[slug], true from public.regions
on conflict (name) do nothing;

insert into public.place_names (name, region_slugs, is_region) values
  ('dar', '{dar-es-salaam}', true), ('dsm', '{dar-es-salaam}', true),
  ('zanzibar', '{mjini-magharibi,kaskazini-unguja,kusini-unguja,kaskazini-pemba,kusini-pemba}', true),
  ('unguja', '{mjini-magharibi,kaskazini-unguja,kusini-unguja}', true),
  ('pemba', '{kaskazini-pemba,kusini-pemba}', true),
  ('zanzibar city', '{mjini-magharibi}', true),
  ('stone town', '{mjini-magharibi}', false),
  ('paje', '{kusini-unguja}', false), ('jambiani', '{kusini-unguja}', false), ('michamvi', '{kusini-unguja}', false), ('kizimkazi', '{kusini-unguja}', false),
  ('nungwi', '{kaskazini-unguja}', false), ('kendwa', '{kaskazini-unguja}', false), ('matemwe', '{kaskazini-unguja}', false), ('kiwengwa', '{kaskazini-unguja}', false),
  ('moshi', '{kilimanjaro}', false), ('marangu', '{kilimanjaro}', false), ('karatu', '{arusha}', false), ('ngorongoro', '{arusha}', false),
  ('bagamoyo', '{pwani}', false), ('kibaha', '{pwani}', false), ('mafia', '{pwani}', false), ('kilwa', '{lindi}', false),
  ('lushoto', '{tanga}', false), ('pangani', '{tanga}', false), ('bukoba', '{kagera}', false), ('musoma', '{mara}', false),
  ('serengeti', '{mara,simiyu,arusha}', false), ('songea', '{ruvuma}', false), ('sumbawanga', '{rukwa}', false), ('mikumi', '{morogoro}', false),
  ('tunduma', '{songwe}', false), ('babati', '{manyara}', false), ('mpanda', '{katavi}', false), ('kahama', '{shinyanga}', false),
  ('mikocheni', '{dar-es-salaam}', false), ('masaki', '{dar-es-salaam}', false), ('msasani', '{dar-es-salaam}', false), ('oysterbay', '{dar-es-salaam}', false),
  ('sinza', '{dar-es-salaam}', false), ('mwenge', '{dar-es-salaam}', false), ('ubungo', '{dar-es-salaam}', false), ('kariakoo', '{dar-es-salaam}', false),
  ('posta', '{dar-es-salaam}', false), ('upanga', '{dar-es-salaam}', false), ('kinondoni', '{dar-es-salaam}', false), ('ilala', '{dar-es-salaam}', false),
  ('temeke', '{dar-es-salaam}', false), ('kigamboni', '{dar-es-salaam}', false), ('mbezi', '{dar-es-salaam}', false), ('tegeta', '{dar-es-salaam}', false),
  ('mbagala', '{dar-es-salaam}', false), ('magomeni', '{dar-es-salaam}', false), ('kijitonyama', '{dar-es-salaam}', false)
on conflict (name) do update set region_slugs = excluded.region_slugs, is_region = excluded.is_region;
