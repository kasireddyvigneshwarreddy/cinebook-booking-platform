import * as bcrypt from 'bcryptjs';
import { PrismaClient, RoleName, SeatCategory } from '@prisma/client';
import { SUPPORTED_CITIES } from '@cinebook/shared';

const prisma = new PrismaClient();

function buildSeatGrid(screenId: string) {
  const rows = [
    { label: 'A', category: SeatCategory.SILVER, price: 160 },
    { label: 'B', category: SeatCategory.SILVER, price: 160 },
    { label: 'C', category: SeatCategory.SILVER, price: 160 },
    { label: 'D', category: SeatCategory.GOLD, price: 240 },
    { label: 'E', category: SeatCategory.GOLD, price: 240 },
    { label: 'F', category: SeatCategory.GOLD, price: 240 },
    { label: 'G', category: SeatCategory.PREMIUM, price: 360 },
    { label: 'H', category: SeatCategory.PREMIUM, price: 360 },
  ];
  const seats: Array<{
    screenId: string;
    rowLabel: string;
    seatNumber: number;
    code: string;
    category: SeatCategory;
    basePrice: number;
  }> = [];

  for (const row of rows) {
    for (let num = 1; num <= 10; num++) {
      seats.push({
        screenId,
        rowLabel: row.label,
        seatNumber: num,
        code: `${row.label}${num}`,
        category: row.category,
        basePrice: row.price,
      });
    }
  }
  return seats;
}

async function main() {
  // 1. Roles
  const roleEntries: Array<{ name: RoleName; description: string }> = [
    { name: 'CUSTOMER', description: 'Standard customer account' },
    { name: 'THEATRE_MANAGER', description: 'Authorized theatre operations manager' },
    { name: 'ADMIN', description: 'Platform administrator' },
  ];
  for (const r of roleEntries) {
    await prisma.role.upsert({
      where: { name: r.name },
      update: { description: r.description },
      create: r,
    });
  }
  const roles = await prisma.role.findMany();
  const roleMap = new Map(roles.map((r) => [r.name, r.id]));

  // 2. Cities
  for (const c of SUPPORTED_CITIES) {
    await prisma.city.upsert({
      where: { slug: c.slug },
      update: { name: c.name, state: c.state },
      create: { name: c.name, state: c.state, slug: c.slug },
    });
  }
  const cities = await prisma.city.findMany();
  const cityMap = new Map(cities.map((c) => [c.slug, c]));

  // 3. Demo Users
  const passwordHash = await bcrypt.hash('CineBook@123', 10);
  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@cinebook.app' },
    update: {},
    create: {
      name: 'CineBook Admin',
      email: 'admin@cinebook.app',
      phone: '+919000000001',
      passwordHash,
      roleId: roleMap.get('ADMIN')!,
      referralCode: 'CINEADMIN',
      preferredCityId: cityMap.get('hyderabad')?.id,
    },
  });

  const managerUser = await prisma.user.upsert({
    where: { email: 'manager@cinebook.app' },
    update: {},
    create: {
      name: 'Arjun Rao (Theatre Manager)',
      email: 'manager@cinebook.app',
      phone: '+919000000002',
      passwordHash,
      roleId: roleMap.get('THEATRE_MANAGER')!,
      referralCode: 'CINEMGR01',
      preferredCityId: cityMap.get('hyderabad')?.id,
    },
  });

  await prisma.user.upsert({
    where: { email: 'customer@cinebook.app' },
    update: {},
    create: {
      name: 'Ananya Sharma',
      email: 'customer@cinebook.app',
      phone: '+919000000003',
      passwordHash,
      roleId: roleMap.get('CUSTOMER')!,
      referralCode: 'ANANYA100',
      preferredCityId: cityMap.get('hyderabad')?.id,
    },
  });

  // 4. Genres
  const genreNames = ['Action', 'Sci-Fi', 'Drama', 'Thriller', 'Comedy', 'Adventure', 'Romance', 'Animation'];
  for (const name of genreNames) {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    await prisma.genre.upsert({
      where: { slug },
      update: { name },
      create: { name, slug },
    });
  }

  // 5. Movies
  const moviesData = [
    {
      title: 'Crimson Horizon',
      slug: 'crimson-horizon',
      synopsis: 'An elite orbital rescue pilot races against solar collapse to bring a stranded crew home.',
      posterUrl: 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=600&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=1400&q=80',
      trailerUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      durationMins: 148,
      language: 'English',
      formats: ['2D', 'IMAX', '4DX'],
      certificate: 'UA',
      releaseDate: new Date('2026-11-15'),
      status: 'NOW_SHOWING' as const,
      isTrending: true,
      isFeatured: true,
      ratingAvg: 4.8,
      ratingCount: 1240,
      genres: ['sci-fi', 'action', 'adventure'],
      cast: [
        { name: 'Vikram Aditya', roleType: 'ACTOR', characterName: 'Cmdr. Dev' },
        { name: 'Meera Nair', roleType: 'ACTOR', characterName: 'Dr. Ira Sen' },
        { name: 'Rohan Kulkarni', roleType: 'DIRECTOR', characterName: 'Director' },
      ],
    },
    {
      title: 'Deccan Express',
      slug: 'deccan-express',
      synopsis: 'A high-stakes heist unfolds aboard an overnight luxury train crossing the Deccan plateau.',
      posterUrl: 'https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?auto=format&fit=crop&w=600&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1478720568477-152d9b164e26?auto=format&fit=crop&w=1400&q=80',
      trailerUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      durationMins: 156,
      language: 'Telugu',
      formats: ['2D', 'Dolby Atmos'],
      certificate: 'UA',
      releaseDate: new Date('2026-11-28'),
      status: 'NOW_SHOWING' as const,
      isTrending: true,
      isFeatured: true,
      ratingAvg: 4.7,
      ratingCount: 980,
      genres: ['action', 'thriller'],
      cast: [
        { name: 'Siddharth Verma', roleType: 'ACTOR', characterName: 'Arjun' },
        { name: 'Keerthi Reddy', roleType: 'ACTOR', characterName: 'Nandini' },
      ],
    },
    {
      title: 'Midnight Raga',
      slug: 'midnight-raga',
      synopsis: 'Two rival classical musicians in Chennai discover a forgotten symphony that changes their lives.',
      posterUrl: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=600&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1507676184212-d03ab07a01bf?auto=format&fit=crop&w=1400&q=80',
      trailerUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      durationMins: 134,
      language: 'Tamil',
      formats: ['2D'],
      certificate: 'U',
      releaseDate: new Date('2026-12-01'),
      status: 'NOW_SHOWING' as const,
      isTrending: true,
      isFeatured: false,
      ratingAvg: 4.6,
      ratingCount: 640,
      genres: ['drama', 'romance'],
      cast: [{ name: 'Karthik Subramanian', roleType: 'ACTOR', characterName: 'Aarav' }],
    },
    {
      title: 'Silicon Shadows',
      slug: 'silicon-shadows',
      synopsis: 'A Bengaluru cybersecurity researcher uncovers a rogue AI trading ring inside a fintech giant.',
      posterUrl: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=600&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=1400&q=80',
      trailerUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      durationMins: 141,
      language: 'Hindi',
      formats: ['2D', 'IMAX'],
      certificate: 'UA',
      releaseDate: new Date('2026-12-04'),
      status: 'NOW_SHOWING' as const,
      isTrending: false,
      isFeatured: true,
      ratingAvg: 4.5,
      ratingCount: 510,
      genres: ['thriller', 'drama'],
      cast: [{ name: 'Rhea Kapoor', roleType: 'ACTOR', characterName: 'Tara' }],
    },
    {
      title: 'Monsoon Laughs',
      slug: 'monsoon-laughs',
      synopsis: 'A chaotic destination wedding in Mumbai turns into a non-stop comedy of mistaken identities.',
      posterUrl: 'https://images.unsplash.com/photo-1524985069026-dd778a71c7b4?auto=format&fit=crop&w=600&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=1400&q=80',
      trailerUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      durationMins: 126,
      language: 'Hindi',
      formats: ['2D'],
      certificate: 'U',
      releaseDate: new Date('2026-11-22'),
      status: 'NOW_SHOWING' as const,
      isTrending: true,
      isFeatured: false,
      ratingAvg: 4.3,
      ratingCount: 410,
      genres: ['comedy', 'romance'],
      cast: [{ name: 'Kabir Malhotra', roleType: 'ACTOR', characterName: 'Rishi' }],
    },
    {
      title: 'Starlight Odyssey',
      slug: 'starlight-odyssey',
      synopsis: 'An animated epic following a young navigator charting moons beyond the Kuiper Belt.',
      posterUrl: 'https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?auto=format&fit=crop&w=600&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1400&q=80',
      trailerUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      durationMins: 112,
      language: 'English',
      formats: ['2D', '3D', 'IMAX'],
      certificate: 'U',
      releaseDate: new Date('2027-01-15'),
      status: 'UPCOMING' as const,
      isTrending: false,
      isFeatured: true,
      ratingAvg: 0,
      ratingCount: 0,
      genres: ['animation', 'adventure', 'sci-fi'],
      cast: [{ name: 'Zoya Khan', roleType: 'ACTOR', characterName: 'Nova (Voice)' }],
    },
  ];

  const createdMovies = [];
  for (const m of moviesData) {
    const { genres, cast, ...movieFields } = m;
    const movie = await prisma.movie.upsert({
      where: { slug: m.slug },
      update: { ...movieFields },
      create: {
        ...movieFields,
        genres: { connect: genres.map((slug) => ({ slug })) },
      },
    });
    const existingCast = await prisma.cast.count({ where: { movieId: movie.id } });
    if (existingCast === 0) {
      await prisma.cast.createMany({
        data: cast.map((c, idx) => ({ ...c, movieId: movie.id, sortOrder: idx })),
      });
    }
    createdMovies.push(movie);
  }

  // 6. Theatres, Screens, Seats, and Manager Assignment across all 6 cities
  const theatreConfigs = [
    { name: 'CineBook IMAX Banjara Hills', slug: 'cinebook-imax-banjara-hills', citySlug: 'hyderabad', address: 'Road No. 12, Banjara Hills, Hyderabad', amenities: ['IMAX', 'Dolby Atmos', 'Recliner', 'Valet'] },
    { name: 'PVR Next Galleria Panjagutta', slug: 'pvr-galleria-panjagutta', citySlug: 'hyderabad', address: 'Panjagutta Metro Mall, Hyderabad', amenities: ['4DX', 'Food Court', 'Wheelchair Access'] },
    { name: 'CineBook Trendset Mall', slug: 'cinebook-trendset-vijayawada', citySlug: 'vijayawada', address: 'MG Road, Benz Circle, Vijayawada', amenities: ['Dolby Atmos', 'Laser Projection'] },
    { name: 'CineBook Phoenix Arena', slug: 'cinebook-phoenix-guntur', citySlug: 'guntur', address: 'Lakshmipuram Main Rd, Guntur', amenities: ['Dolby 7.1', 'Parking'] },
    { name: 'CineBook Orion Luxe', slug: 'cinebook-orion-bengaluru', citySlug: 'bengaluru', address: 'Brigade Gateway, Malleshwaram, Bengaluru', amenities: ['IMAX', 'Gold Class', 'Dolby Atmos'] },
    { name: 'CineBook Palazzo Forum', slug: 'cinebook-palazzo-chennai', citySlug: 'chennai', address: 'Vadapalani, Chennai', amenities: ['IMAX', '4DX', 'Laser'] },
    { name: 'CineBook Maison Jio World', slug: 'cinebook-maison-mumbai', citySlug: 'mumbai', address: 'Bandra Kurla Complex, Mumbai', amenities: ['IMAX', 'Luxury Lounge', 'Dolby Atmos'] },
  ];

  const createdScreens = [];
  for (const t of theatreConfigs) {
    const city = cityMap.get(t.citySlug)!;
    const theatre = await prisma.theatre.upsert({
      where: { slug: t.slug },
      update: { name: t.name, address: t.address, amenities: t.amenities },
      create: {
        name: t.name,
        slug: t.slug,
        address: t.address,
        cityId: city.id,
        amenities: t.amenities,
      },
    });

    await prisma.theatreManager.upsert({
      where: { userId_theatreId: { userId: managerUser.id, theatreId: theatre.id } },
      update: {},
      create: { userId: managerUser.id, theatreId: theatre.id },
    });

    const screen = await prisma.screen.upsert({
      where: { theatreId_screenNumber: { theatreId: theatre.id, screenNumber: 1 } },
      update: {},
      create: {
        theatreId: theatre.id,
        name: 'Audi 1 - Laser IMAX',
        screenNumber: 1,
        capacity: 80,
        soundSystem: 'Dolby Atmos',
        format: 'IMAX',
      },
    });

    const seatCount = await prisma.seat.count({ where: { screenId: screen.id } });
    if (seatCount === 0) {
      await prisma.seat.createMany({ data: buildSeatGrid(screen.id) });
    }
    createdScreens.push(screen);
  }

  // 7. Shows & ShowSeats (for NOW_SHOWING movies across screens)
  const nowShowing = createdMovies.filter((m) => m.status === 'NOW_SHOWING');
  const existingShowCount = await prisma.show.count();
  if (existingShowCount === 0) {
    const baseDate = new Date();
    baseDate.setMinutes(0, 0, 0);
    const slotOffsets = [10, 14, 18, 21];

    for (const screen of createdScreens) {
      const screenSeats = await prisma.seat.findMany({ where: { screenId: screen.id } });
      for (let d = 0; d < 2; d++) {
        for (let sIdx = 0; sIdx < slotOffsets.length; sIdx++) {
          const movie = nowShowing[(sIdx + d) % nowShowing.length];
          const startTime = new Date(baseDate);
          startTime.setDate(baseDate.getDate() + d);
          startTime.setHours(slotOffsets[sIdx], 30, 0, 0);
          if (startTime.getTime() < Date.now()) {
            startTime.setDate(startTime.getDate() + 2);
          }
          const endTime = new Date(startTime.getTime() + movie.durationMins * 60000);

          const show = await prisma.show.create({
            data: {
              movieId: movie.id,
              screenId: screen.id,
              startTime,
              endTime,
              language: movie.language,
              format: movie.formats[0] || '2D',
              silverPrice: 160,
              goldPrice: 240,
              premiumPrice: 360,
            },
          });

          await prisma.showSeat.createMany({
            data: screenSeats.map((seat) => ({
              showId: show.id,
              seatId: seat.id,
              price: seat.category === 'PREMIUM' ? 360 : seat.category === 'GOLD' ? 240 : 160,
              status: 'AVAILABLE',
            })),
          });
        }
      }
    }
  }

  // 8. Coupons
  const coupons = [
    {
      code: 'CINEFIRST',
      description: 'Flat ₹100 off on your first CineBook ticket order (min ₹400)',
      discountType: 'FIXED' as const,
      discountValue: 100,
      minOrderAmount: 400,
      usageLimit: 5000,
      validUntil: new Date('2027-12-31'),
    },
    {
      code: 'WEEKEND20',
      description: '20% off up to ₹150 on weekend shows',
      discountType: 'PERCENTAGE' as const,
      discountValue: 20,
      maxDiscount: 150,
      minOrderAmount: 300,
      usageLimit: 5000,
      validUntil: new Date('2027-12-31'),
    },
  ];
  for (const coupon of coupons) {
    await prisma.coupon.upsert({
      where: { code: coupon.code },
      update: coupon,
      create: coupon,
    });
  }

  // 9. Event Categories & Events
  const catSpecs = [
    { name: 'Concerts', slug: 'concerts', type: 'CONCERTS' as const },
    { name: 'Sports', slug: 'sports', type: 'SPORTS' as const },
    { name: 'Comedy', slug: 'comedy', type: 'COMEDY' as const },
    { name: 'Theatre', slug: 'theatre', type: 'THEATRE' as const },
    { name: 'Festivals', slug: 'festivals', type: 'FESTIVALS' as const },
    { name: 'Special Events', slug: 'special-events', type: 'SPECIAL_EVENTS' as const },
  ];
  for (const cat of catSpecs) {
    await prisma.eventCategory.upsert({
      where: { slug: cat.slug },
      update: cat,
      create: cat,
    });
  }
  const eventCats = await prisma.eventCategory.findMany();
  const catMap = new Map(eventCats.map((c) => [c.type, c.id]));

  const eventsData = [
    {
      title: 'Arijit & Symphony Live Tour',
      slug: 'arijit-symphony-live-hyderabad',
      description: 'An unforgettable stadium concert featuring orchestral arrangements and timeless hits.',
      categoryType: 'CONCERTS' as const,
      citySlug: 'hyderabad',
      venueName: 'Gachibowli Indoor Arena',
      venueAddress: 'Gachibowli, Hyderabad',
      posterUrl: 'https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?auto=format&fit=crop&w=800&q=80',
      organizer: 'CineBook Live',
      isFeatured: true,
      daysAhead: 14,
      tiers: [
        { name: 'Silver Fan Zone', price: 1499, totalQty: 300 },
        { name: 'Gold Lounge', price: 2999, totalQty: 150 },
        { name: 'VIP Pit', price: 4999, totalQty: 60 },
      ],
    },
    {
      title: 'Premier T20 Clash: Hyderabad vs Bengaluru',
      slug: 'premier-t20-hyd-vs-blr',
      description: 'Floodlit T20 cricket thriller under the stadium lights.',
      categoryType: 'SPORTS' as const,
      citySlug: 'hyderabad',
      venueName: 'Rajiv Gandhi International Stadium',
      venueAddress: 'Uppal, Hyderabad',
      posterUrl: 'https://images.unsplash.com/photo-1531415074968-036ba1b575da?auto=format&fit=crop&w=800&q=80',
      organizer: 'Deccan Cricket League',
      isFeatured: true,
      daysAhead: 10,
      tiers: [
        { name: 'East Stand', price: 899, totalQty: 500 },
        { name: 'Pavilion Club', price: 2499, totalQty: 200 },
      ],
    },
    {
      title: 'Bengaluru Stand-Up Gala',
      slug: 'bengaluru-standup-gala',
      description: 'Top touring comedians bring 90 minutes of sharp observational comedy.',
      categoryType: 'COMEDY' as const,
      citySlug: 'bengaluru',
      venueName: 'Indiranagar Comedy Club',
      venueAddress: '100 Feet Rd, Indiranagar, Bengaluru',
      posterUrl: 'https://images.unsplash.com/photo-1585699324551-f6c309eedeca?auto=format&fit=crop&w=800&q=80',
      organizer: 'LaughFactory India',
      isFeatured: false,
      daysAhead: 7,
      tiers: [{ name: 'General Seating', price: 599, totalQty: 180 }],
    },
    {
      title: 'Mumbai Film & Jazz Festival',
      slug: 'mumbai-film-jazz-festival',
      description: 'Open-air indie screenings paired with live sunset jazz ensembles.',
      categoryType: 'FESTIVALS' as const,
      citySlug: 'mumbai',
      venueName: 'Jio World Garden',
      venueAddress: 'BKC, Mumbai',
      posterUrl: 'https://images.unsplash.com/photo-1533174072545-7a4b6ad7a6c3?auto=format&fit=crop&w=800&q=80',
      organizer: 'CineBook Cultural',
      isFeatured: true,
      daysAhead: 20,
      tiers: [{ name: 'Day Pass', price: 1199, totalQty: 400 }],
    },
  ];

  for (const ev of eventsData) {
    const startTime = new Date(Date.now() + ev.daysAhead * 86400000);
    const event = await prisma.event.upsert({
      where: { slug: ev.slug },
      update: {},
      create: {
        title: ev.title,
        slug: ev.slug,
        description: ev.description,
        categoryId: catMap.get(ev.categoryType)!,
        cityId: cityMap.get(ev.citySlug)!.id,
        venueName: ev.venueName,
        venueAddress: ev.venueAddress,
        posterUrl: ev.posterUrl,
        organizer: ev.organizer,
        startTime,
        isFeatured: ev.isFeatured,
      },
    });
    const tierCount = await prisma.eventTicket.count({ where: { eventId: event.id } });
    if (tierCount === 0) {
      await prisma.eventTicket.createMany({
        data: ev.tiers.map((t) => ({ ...t, eventId: event.id })),
      });
    }
  }

  // 10. Promotional Banners
  const bannerCount = await prisma.promotionalBanner.count();
  if (bannerCount === 0) {
    await prisma.promotionalBanner.createMany({
      data: [
        {
          title: 'Use Code CINEFIRST for ₹100 Off',
          subtitle: 'Instant savings on your first IMAX or Dolby Atmos booking.',
          imageUrl: 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=1400&q=80',
          linkUrl: '/movies',
          badge: 'LIMITED OFFER',
          sortOrder: 1,
        },
        {
          title: 'Live Stadium Cricket & Arena Concerts',
          subtitle: 'Book verified QR entry passes across 6 cities in seconds.',
          imageUrl: 'https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?auto=format&fit=crop&w=1400&q=80',
          linkUrl: '/events',
          badge: 'LIVE EVENTS',
          sortOrder: 2,
        },
      ],
    });
  }

  await prisma.activityLog.create({
    data: {
      actorId: adminUser.id,
      action: 'DATABASE_SEEDED',
      entityType: 'System',
      metadata: { cities: cities.length, movies: createdMovies.length },
    },
  });

  console.log('CineBook database seed completed.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
