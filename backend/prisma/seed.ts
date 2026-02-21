import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
    console.log('🌱 Seeding SokoSync database...\n');

    // ============================
    // Create Farm Clusters
    // ============================
    console.log('Creating farm clusters...');
    const clusters = await Promise.all([
        prisma.farmCluster.create({
            data: {
                name: 'Kiambu Cluster',
                centerLat: -1.1714,
                centerLng: 36.8358,
                radius: 15000,
                crisisStatus: 'normal',
            },
        }),
        prisma.farmCluster.create({
            data: {
                name: 'Limuru Cluster',
                centerLat: -1.1127,
                centerLng: 36.6415,
                radius: 10000,
                crisisStatus: 'normal',
            },
        }),
        prisma.farmCluster.create({
            data: {
                name: 'Thika Cluster',
                centerLat: -1.0396,
                centerLng: 37.0900,
                radius: 12000,
                crisisStatus: 'normal',
            },
        }),
    ]);

    // ============================
    // Create Hotels
    // ============================
    console.log('Creating hotels...');
    const hotels = await Promise.all([
        prisma.hotel.create({
            data: {
                name: 'Serena Hotel Nairobi',
                kraPin: 'P051234567A',
                latitude: -1.2833,
                longitude: 36.8219,
                contactPerson: 'Chef James Mwangi',
                phoneNumber: '+254712345001',
                email: 'procurement@serena.co.ke',
                trustScore: 85.0,
                crisisAllocationWeight: 1.5,
            },
        }),
        prisma.hotel.create({
            data: {
                name: 'Villa Rosa Kempinski',
                kraPin: 'P051234568B',
                latitude: -1.2602,
                longitude: 36.8031,
                contactPerson: 'Chef Sarah Otieno',
                phoneNumber: '+254712345002',
                email: 'kitchen@kempinski.co.ke',
                trustScore: 90.0,
                crisisAllocationWeight: 1.8,
            },
        }),
        prisma.hotel.create({
            data: {
                name: 'Fairmont The Norfolk',
                kraPin: 'P051234569C',
                latitude: -1.2741,
                longitude: 36.8149,
                contactPerson: 'Chef David Kamau',
                phoneNumber: '+254712345003',
                email: 'food@norfolk.co.ke',
                trustScore: 78.0,
                crisisAllocationWeight: 1.2,
            },
        }),
    ]);

    // ============================
    // Create Farmers
    // ============================
    console.log('Creating farmers...');
    const farmers = await Promise.all([
        prisma.farmer.create({
            data: {
                name: 'Grace Wanjiku',
                kraPin: 'A001234567B',
                phoneNumber: '+254722100001',
                language: 'sw',
                latitude: -1.1650,
                longitude: 36.8300,
                farmClusterId: clusters[0].id,
                trustScore: 92.5,
                fulfillmentRate: 95.0,
                responseTimeAvg: 120,
            },
        }),
        prisma.farmer.create({
            data: {
                name: 'John Odera',
                phoneNumber: '+254722100002',
                language: 'en',
                latitude: -1.1100,
                longitude: 36.6400,
                farmClusterId: clusters[1].id,
                trustScore: 78.0,
                fulfillmentRate: 82.0,
                responseTimeAvg: 300,
            },
        }),
        prisma.farmer.create({
            data: {
                name: 'Mary Njeri',
                kraPin: 'A001234569D',
                phoneNumber: '+254722100003',
                language: 'sw',
                latitude: -1.0400,
                longitude: 37.0850,
                farmClusterId: clusters[2].id,
                trustScore: 88.0,
                fulfillmentRate: 90.0,
                responseTimeAvg: 180,
            },
        }),
        prisma.farmer.create({
            data: {
                name: 'Peter Kipchoge',
                phoneNumber: '+254722100004',
                language: 'en',
                latitude: -1.1750,
                longitude: 36.8450,
                farmClusterId: clusters[0].id,
                trustScore: 65.0,
                fulfillmentRate: 70.0,
                responseTimeAvg: 600,
            },
        }),
    ]);

    // ============================
    // Create Produce
    // ============================
    console.log('Creating produce listings...');
    await Promise.all([
        prisma.produce.create({
            data: {
                name: 'Tomatoes',
                category: 'vegetables',
                unit: 'kg',
                pricePerUnit: 80.0,
                availableQuantity: 200,
                farmerId: farmers[0].id,
                harvestDate: new Date('2026-02-18'),
                expiryDate: new Date('2026-02-25'),
                qrCode: `QR-TOM-${Date.now()}-001`,
            },
        }),
        prisma.produce.create({
            data: {
                name: 'Spinach',
                category: 'vegetables',
                unit: 'kg',
                pricePerUnit: 60.0,
                availableQuantity: 150,
                farmerId: farmers[0].id,
                harvestDate: new Date('2026-02-18'),
                expiryDate: new Date('2026-02-22'),
                qrCode: `QR-SPN-${Date.now()}-002`,
            },
        }),
        prisma.produce.create({
            data: {
                name: 'Avocados',
                category: 'fruits',
                unit: 'kg',
                pricePerUnit: 120.0,
                availableQuantity: 100,
                farmerId: farmers[1].id,
                harvestDate: new Date('2026-02-17'),
                expiryDate: new Date('2026-02-28'),
                qrCode: `QR-AVO-${Date.now()}-003`,
            },
        }),
        prisma.produce.create({
            data: {
                name: 'Fresh Milk',
                category: 'dairy',
                unit: 'liter',
                pricePerUnit: 65.0,
                availableQuantity: 300,
                farmerId: farmers[2].id,
                harvestDate: new Date('2026-02-19'),
                expiryDate: new Date('2026-02-21'),
                qrCode: `QR-MLK-${Date.now()}-004`,
            },
        }),
        prisma.produce.create({
            data: {
                name: 'Coriander (Dhania)',
                category: 'herbs',
                unit: 'kg',
                pricePerUnit: 200.0,
                availableQuantity: 50,
                farmerId: farmers[3].id,
                harvestDate: new Date('2026-02-19'),
                expiryDate: new Date('2026-02-22'),
                qrCode: `QR-COR-${Date.now()}-005`,
            },
        }),
        prisma.produce.create({
            data: {
                name: 'Farm Eggs',
                category: 'eggs',
                unit: 'piece',
                pricePerUnit: 15.0,
                availableQuantity: 500,
                farmerId: farmers[2].id,
                harvestDate: new Date('2026-02-19'),
                expiryDate: new Date('2026-03-05'),
                qrCode: `QR-EGG-${Date.now()}-006`,
            },
        }),
        prisma.produce.create({
            data: {
                name: 'Mangoes',
                category: 'fruits',
                unit: 'kg',
                pricePerUnit: 100.0,
                availableQuantity: 80,
                farmerId: farmers[1].id,
                harvestDate: new Date('2026-02-17'),
                expiryDate: new Date('2026-02-27'),
                qrCode: `QR-MNG-${Date.now()}-007`,
            },
        }),
    ]);

    // ============================
    // Create Drivers
    // ============================
    console.log('Creating drivers...');
    await Promise.all([
        prisma.driver.create({
            data: {
                name: 'Samuel Maina',
                phoneNumber: '+254733200001',
                vehicleRegistration: 'KMCA 123X',
                trustScore: 85.0,
                currentLat: -1.2200,
                currentLng: 36.8500,
                completedDeliveries: 156,
                deviceId: 'device-001',
            },
        }),
        prisma.driver.create({
            data: {
                name: 'Tom Okello',
                phoneNumber: '+254733200002',
                vehicleRegistration: 'KMCB 456Y',
                trustScore: 72.0,
                currentLat: -1.1500,
                currentLng: 36.7000,
                completedDeliveries: 89,
                deviceId: 'device-002',
            },
        }),
    ]);

    // ============================
    // Create Admin User
    // ============================
    console.log('Creating admin user...');
    const hashedPassword = await bcrypt.hash('admin123', 12);
    await prisma.user.create({
        data: {
            email: 'admin@sokosync.com',
            password: hashedPassword,
            role: 'admin',
        },
    });

    // Create hotel staff user
    await prisma.user.create({
        data: {
            email: 'chef@serena.co.ke',
            password: await bcrypt.hash('hotel123', 12),
            role: 'hotel_staff',
            entityId: hotels[0].id,
        },
    });

    // ============================
    // System Config
    // ============================
    console.log('Setting system config...');
    await prisma.systemConfig.create({
        data: {
            key: 'crisis_mode',
            value: { enabled: false },
        },
    });

    console.log('\n✅ Seed complete!');
    console.log(`   → ${clusters.length} farm clusters`);
    console.log(`   → ${hotels.length} hotels`);
    console.log(`   → ${farmers.length} farmers`);
    console.log(`   → 7 produce listings`);
    console.log(`   → 2 drivers`);
    console.log(`   → 2 users (admin, hotel_staff)`);
    console.log('\n   Admin login: admin@sokosync.com / admin123');
    console.log('   Hotel login: chef@serena.co.ke / hotel123\n');
}

main()
    .catch((e) => {
        console.error('Seed failed:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
