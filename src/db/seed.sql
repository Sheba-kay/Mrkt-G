-- ==============================================================================
-- EAST AFRICAN CATTLE MARKETPLACE
-- COMPLETE POSTGRESQL SEED DATA
-- Populate realistic initial livestock catalog, market indices, and users
-- ==============================================================================

-- 1. SEED BREEDS MATRIX
INSERT INTO breeds (id, name, origin, primary_use, horns_characteristic, climate_tolerance, typical_weight_range, description, image_url)
VALUES
('ankole', 'Ankole Longhorn', 'Uganda (Western Kraals) / Great Lakes', 'Cultural & Beef', 'Magnificent crescent white horns up to 2.4m', 'Exceptional heat and tick resistance; thrives on coarse natural savannah forage', '400 - 680 kg', 'Ancient Sanga breed famous for immense iconic horns, high disease resistance, lean beef, and deep cultural heritage across pastoral communities.', 'https://images.unsplash.com/photo-1570042225831-d98fa7577f1e?auto=format&fit=crop&w=1200&q=80'),
('boran', 'Boran Beef', 'Boran Plateau (Kenya/Ethiopia/Somalia)', 'Beef', 'Short, erect horns with distinctive muscular hump', 'High drought tolerance, outstanding feed conversion, and rapid weight gain in arid zones', '450 - 750 kg', 'Premier East African zebu beef breed with deep body conformation, docile temperament, and high carcass yield popular with commercial feedlots.', 'https://images.unsplash.com/photo-1546445317-29f4545e9d53?auto=format&fit=crop&w=1200&q=80'),
('friesian', 'Holstein Friesian Cross', 'European Origin x Local Pastoral Cross', 'Dairy', 'Polled (Hornless) or short dehorned', 'Moderate heat tolerance; requires shaded paddock management and regular tick spraying', '450 - 650 kg', 'High-volume commercial dairy breed adapted through crossbreeding with local Zebu/Ankole for robust daily milk yields under zero-grazing.', 'https://images.unsplash.com/photo-1527153857715-3908f2ae5e81?auto=format&fit=crop&w=1200&q=80'),
('zebu', 'Small East African Zebu', 'Indigenous East Africa & Karamoja', 'Dual Purpose', 'Short curved horns, prominent thoracic hump', 'Extreme drought, tsetse fly, and rinderpest resilience; thrives under hard nomadism', '250 - 420 kg', 'Hardy indigenous pastoral workhorse providing rich butterfat milk, draft power for ploughing, and tender beef in semi-arid rangelands.', 'https://images.unsplash.com/photo-1500595046743-cd271d694d30?auto=format&fit=crop&w=1200&q=80'),
('sahiwal', 'Sahiwal', 'Subcontinent via Kenya National Studs', 'Dual Purpose', 'Short stumpy horns, loose pendulous dewlap', 'Tick resistant and heat hardy with placid milking demeanor', '380 - 600 kg', 'Renowned dual-purpose Zebu breed producing 10-18 liters of high-fat milk per day with excellent beef conformation.', 'https://images.unsplash.com/photo-1596733430284-f7437764b1a9?auto=format&fit=crop&w=1200&q=80')
ON CONFLICT (id) DO NOTHING;

-- 2. SEED SAMPLE PASTORAL USERS
INSERT INTO users (id, name, phone, email, role, verification_status, verified_phone, verified_id, avatar_url, location, district, subcounty, farm_name, bio, rating, review_count, active_listings_count, sold_listings_count)
VALUES
('usr-1', 'Mzee Mugisha Emmanuel', '+256 772 123456', 'mugisha.kraal@gmail.com', 'seller', 'verified', TRUE, TRUE, 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80', 'Rwemikoma, Kiruhura', 'Kiruhura', 'Kanyaryeru', 'Rwemikoma Royal Ankole Studs', 'Third generation pastoralist in the Nyabushozi cattle corridor specializing in pedigree trophy-horn Ankole genetics and disease-free breeding heifers.', 4.95, 24, 6, 48),
('usr-2', 'Grace Atim Chemutai', '+256 701 987654', 'grace.atim@sorotiranch.ug', 'seller', 'verified', TRUE, TRUE, 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=300&q=80', 'Arapai Plains, Soroti', 'Soroti', 'Arapai', 'Teso Heritage Livestock Farm', 'Supplying certified disease-hardy Short-Horned Zebu draft pairs and fattened commercial beef steers with veterinary health passbooks.', 4.88, 19, 4, 32),
('usr-3', 'Hajji Rashid Semakula', '+256 752 456789', 'rashid.momo@kyetume.ug', 'seller', 'verified', TRUE, TRUE, 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=300&q=80', 'Kyetume Terminal, Mukono', 'Mukono', 'Nakisunga', 'Semakula Commercial Livestock Hub', 'Wholesale cattle trader operating directly out of Kyetume livestock yards. Fast turnaround with digital weighbridge certificates and transport logistics.', 4.92, 41, 5, 89),
('usr-4', 'Dr. Patrick Byaruhanga', '+256 782 555888', 'byaruhanga.vet@livestock.go.ug', 'admin', 'verified', TRUE, TRUE, 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=300&q=80', 'Ministry Zonal Vet Office, Mbarara', 'Mbarara', 'Kamukuzi', 'Uganda Veterinary Board Inspection Officer', 'Senior Livestock Quarantine Moderator & District Veterinary Health Officer overseeing animal transit permits.', 5.00, 8, 0, 0)
ON CONFLICT (id) DO NOTHING;

-- 3. SEED DISTRICT LIVEWEIGHT PRICE BENCHMARKS
INSERT INTO district_price_indices (id, district, region, market_name, market_days, average_price_per_kg_live, change_percent_week, volume_traded_weekly, demand_level, supply_level, quarantine_status, ankole_price_per_kg, boran_price_per_kg, friesian_cross_price_per_kg, zebu_price_per_kg, slaughter_steer_price_per_kg, breeding_heifer_avg_price, dairy_cow_avg_price, stud_bull_avg_price, key_notes)
VALUES
('dist-1', 'Mbarara', 'South Western', 'Rwentobo & Biharwe Cattle Hub', '["Monday", "Thursday"]'::jsonb, 8600, 3.20, 1450, 'Very High', 'Adequate', 'Free / Clear', 8800, 9200, 7900, 7500, 8900, 2800000, 4200000, 5500000, 'Heavy buyer competition from Kampala meat processors; premium paid for Ankole trophy horns.'),
('dist-2', 'Kiruhura', 'South Western', 'Sanga & Nyakashashara Kraal Yard', '["Tuesday", "Friday"]'::jsonb, 8900, 4.10, 1980, 'Very High', 'Tight', 'Free / Clear', 9400, 9500, 8300, 7800, 9100, 3200000, 4500000, 6800000, 'Prime origin for pedigree Ankole genetics. Steady demand for heifers for cross-breeding programs.'),
('dist-3', 'Nakasongola', 'Central / Cattle Corridor', 'Nabiswera & Kakooge Cattle Mart', '["Wednesday", "Saturday"]'::jsonb, 8200, -1.20, 1120, 'High', 'Adequate', 'Free / Clear', 8100, 8700, 7600, 7400, 8400, 2400000, 3600000, 4800000, 'Strategic corridor transit hub. Excellent Boran and Zebu beef lots with direct highway access.'),
('dist-4', 'Mukono / Kyetume', 'Central / Cattle Corridor', 'Kyetume Livestock Terminal', '["Wednesday", "Saturday"]'::jsonb, 9600, 2.80, 2600, 'Very High', 'Constrained', 'Free / Clear', 9500, 9900, 8900, 8400, 9800, 2900000, 4100000, 5800000, 'Primary wholesale hub serving metropolitan Kampala. Weighbridge operational on market mornings.'),
('dist-5', 'Ntungamo', 'South Western', 'Rubaare & Kafunjo Ground', '["Thursday", "Sunday"]'::jsonb, 8400, 1.50, 1300, 'High', 'Adequate', 'Free / Clear', 8700, 9000, 8100, 7300, 8600, 2700000, 3900000, 5200000, 'Active cross-border trade route. High quality pasture-raised Ankole steers ready for fattening.'),
('dist-6', 'Soroti', 'Eastern', 'Arapai Cattle Mart', '["Thursday"]'::jsonb, 7800, 3.60, 1650, 'High', 'Adequate', 'Free / Clear', 7900, 8400, 7400, 7600, 8100, 1950000, 2900000, 3900000, 'Eastern hub renowned for hearty Short-Horned Zebu and draught oxen pairs.')
ON CONFLICT (district) DO NOTHING;

-- 4. SEED HISTORICAL PRICE TRENDS
INSERT INTO historical_price_trends (id, month_label, year, month_number, ankole_price_per_kg, boran_price_per_kg, friesian_cross_price_per_kg, zebu_price_per_kg, national_average_kg, season_tag)
VALUES
('ht-1', 'Sep 2025', 2025, 9, 7800, 8200, 7200, 6900, 7525, 'Post-Dry Recovery'),
('ht-2', 'Oct 2025', 2025, 10, 8000, 8400, 7400, 7100, 7725, 'Short Rains Pasture Flush'),
('ht-3', 'Nov 2025', 2025, 11, 8200, 8650, 7600, 7250, 7925, NULL),
('ht-4', 'Dec 2025', 2025, 12, 9100, 9600, 8400, 8100, 8800, 'Festive Holiday Peak'),
('ht-5', 'Jan 2026', 2026, 1, 8300, 8700, 7700, 7300, 8000, 'Post-Holiday Cooling'),
('ht-6', 'Feb 2026', 2026, 2, 8100, 8500, 7500, 7100, 7800, 'Dry Season Dip'),
('ht-7', 'Mar 2026', 2026, 3, 8400, 8800, 7800, 7400, 8100, 'Long Rains Onset'),
('ht-8', 'Apr 2026', 2026, 4, 8650, 9100, 8050, 7650, 8360, 'Peak Forage Growth'),
('ht-9', 'May 2026', 2026, 5, 8800, 9300, 8200, 7800, 8525, NULL),
('ht-10', 'Jun 2026', 2026, 6, 9200, 9750, 8500, 8200, 8910, 'Eid-al-Adha Livestock Spike'),
('ht-11', 'Jul 2026', 2026, 7, 8500, 8900, 7900, 7500, 8200, 'Mid-Year Market Readjustment'),
('ht-12', 'Aug 2026', 2026, 8, 8750, 9250, 8150, 7750, 8475, 'Current Week Live Benchmark')
ON CONFLICT (id) DO NOTHING;

-- 5. SEED CATTLE MARKET DAYS
INSERT INTO cattle_market_days (id, name, district, location, days_schedule, estimated_heads_per_day, primary_breeds, facilities, veterinary_presence, loading_ramps, weighbridge_available)
VALUES
('mkt-1', 'Kyetume Cattle Mart & Abattoir Yard', 'Mukono', 'Kyetume Trading Centre, along Jinja Road bypass', 'Wednesdays & Saturdays (5:00 AM - 2:00 PM)', 2600, '["Ankole", "Boran", "Friesian", "Zebu"]'::jsonb, '["Electronic Weighbridge", "Veterinary Checkpost", "Bank Agents / Mobile Money Tents", "Offloading Ramps"]'::jsonb, TRUE, TRUE, TRUE),
('mkt-2', 'Rwentobo Livestock Hub', 'Mbarara / Ntungamo border', 'Rwentobo Town, Mbarara-Kabale Highway', 'Mondays (6:00 AM - 1:00 PM)', 1800, '["Ankole Longhorn", "Boran Beef", "Cross Heifers"]'::jsonb, '["Dip Tank Treatment Point", "Holding Bomas", "Veterinary Inspection Shed", "Transporter Assembly Point"]'::jsonb, TRUE, TRUE, FALSE),
('mkt-3', 'Sanga Pastoral Gathering', 'Kiruhura', 'Sanga Town, adjacent to Lake Mburo corridor', 'Tuesdays & Fridays (6:00 AM - 12:00 PM)', 1400, '["Registered Ankole Longhorns", "Dairy Heifers", "Stud Bulls"]'::jsonb, '["Genetics Registration Desk", "Shaded Pens", "Veterinary Tagging Office"]'::jsonb, TRUE, TRUE, FALSE),
('mkt-4', 'Nabiswera Livestock Mart', 'Nakasongola', 'Nabiswera Centre, Central Corridor', 'Wednesdays (6:30 AM - 3:00 PM)', 1100, '["Boran", "Zebu", "Fattened Steers"]'::jsonb, '["Watering Troughs", "Loading Chutes", "District Permit Clearance Desk"]'::jsonb, TRUE, TRUE, TRUE)
ON CONFLICT (id) DO NOTHING;

-- 6. SEED SAMPLE CATTLE LISTINGS
INSERT INTO cattle_listings (id, seller_id, title, cattle_type, breed, breed_id, sex, age_years, age_months, weight_kg, price_ugx, negotiable, district, subcounty, distance_km, description, health_status, vaccination_status, horns, purpose, status, views_count, favorites_count, inquiries_count, featured)
VALUES
('cat-1', 'usr-1', 'Champion Royal Ankole Stud Bull - 2.1m Horn Span', 'Bull', 'Ankole Longhorn', 'ankole', 'Male', 4, 6, 620.00, 6800000, TRUE, 'Kiruhura', 'Kanyaryeru', 12.5, 'Pedigree Bahima bloodline stud bull with symmetrical ivory horns. Exceptionally calm temperament, proven sire with multiple healthy calves in Nyabushozi.', 'Dewormed monthly, tick spray twice weekly, Brucellosis negative', 'FMD, Anthrax & Blackquarter certified', 'Long Horned', 'Breeding', 'active', 412, 58, 19, TRUE),
('cat-2', 'usr-2', 'Fattened Boran Commercial Beef Steer (Feedlot Ready)', 'Steer', 'Boran', 'boran', 'Male', 3, 0, 480.00, 3900000, TRUE, 'Soroti', 'Arapai', 45.0, 'Heavy framed Boran steer fattened on natural sorghum and molasses pasture mix. Ideal for commercial meat butchery with high dressing percentage.', 'Fully dewormed, healthy rumination', 'FMD & CBPP stamped by Soroti DVO', 'Polled (Hornless)', 'Beef', 'active', 289, 34, 12, FALSE),
('cat-3', 'usr-3', 'Friesian x Ankole F1 Dairy Heifer (18L Daily Yield Potential)', 'Heifer', 'Friesian Cross', 'friesian', 'Female', 2, 4, 390.00, 3400000, TRUE, 'Mukono', 'Nakisunga', 8.0, 'First lactation maiden heifer sired via artificial insemination with World Dairy Expo Holstein semen. Docile and habituated to machine milking.', 'Regular mastitis test clear, clean udder conformation', 'Lumpy Skin & FMD vaccinated', 'Dehorned', 'Dairy', 'active', 378, 49, 23, TRUE)
ON CONFLICT (id) DO NOTHING;

-- 7. SEED CATTLE PHOTOS
INSERT INTO cattle_photos (id, cattle_id, photo_url, display_order, is_primary)
VALUES
('pho-1', 'cat-1', 'https://images.unsplash.com/photo-1570042225831-d98fa7577f1e?auto=format&fit=crop&w=1200&q=80', 0, TRUE),
('pho-2', 'cat-2', 'https://images.unsplash.com/photo-1546445317-29f4545e9d53?auto=format&fit=crop&w=1200&q=80', 0, TRUE),
('pho-3', 'cat-3', 'https://images.unsplash.com/photo-1527153857715-3908f2ae5e81?auto=format&fit=crop&w=1200&q=80', 0, TRUE)
ON CONFLICT (id) DO NOTHING;

-- 8. SEED VERIFIED REVIEWS
INSERT INTO reviews (id, reviewer_id, seller_id, cattle_id, cattle_title, rating, comment, verified_deal, reviewer_role)
VALUES
('rev-1', 'usr-3', 'usr-1', 'cat-1', 'Champion Royal Ankole Stud Bull', 5, 'Mzee Mugisha is a true master of pastoral genetics. The Ankole bull arrived in Kampala via livestock hauler in perfect condition with official health passbooks.', TRUE, 'Commercial Feedlot Manager'),
('rev-2', 'usr-1', 'usr-2', 'cat-2', 'Fattened Boran Commercial Beef Steer', 5, 'Fast delivery across the central corridor. The Boran steer was weighed on arrival at 482kg, exactly as estimated.', TRUE, 'Verified Buyer')
ON CONFLICT (id) DO NOTHING;
