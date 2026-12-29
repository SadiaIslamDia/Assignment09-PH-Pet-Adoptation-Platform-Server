require('dotenv').config();
const { connectDB, getCollections } = require('../config/db');

const SAMPLE_PETS = [
  {
    name: 'Bella',
    species: 'Dog',
    breed: 'Golden Retriever',
    age: 2,
    gender: 'Female',
    imageUrl: 'https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=800&q=80',
    healthStatus: 'Healthy',
    vaccinationStatus: 'Fully Vaccinated',
    location: 'Portland, OR',
    adoptionFee: 120,
    description:
      'Friendly, house-trained Golden Retriever who loves morning walks, fetch, and gentle play with children.',
    ownerName: 'HappyTails Shelter',
    ownerEmail: 'shelter@happytails-adopt.org',
    status: 'available',
  },
  {
    name: 'Max',
    species: 'Dog',
    breed: 'Beagle',
    age: 3,
    gender: 'Male',
    imageUrl: 'https://images.unsplash.com/photo-1505628346881-b72b27e84530?auto=format&fit=crop&w=800&q=80',
    healthStatus: 'Healthy',
    vaccinationStatus: 'Fully Vaccinated',
    location: 'Seattle, WA',
    adoptionFee: 95,
    description:
      'Curious and affectionate Beagle who enjoys sniffing trails and curling up on the couch after dinner.',
    ownerName: 'HappyTails Shelter',
    ownerEmail: 'shelter@happytails-adopt.org',
    status: 'available',
  },
  {
    name: 'Charlie',
    species: 'Dog',
    breed: 'Border Collie',
    age: 1.5,
    gender: 'Male',
    imageUrl: 'https://images.unsplash.com/photo-1503256207526-0d5d80fa2f47?auto=format&fit=crop&w=800&q=80',
    healthStatus: 'Healthy',
    vaccinationStatus: 'Fully Vaccinated',
    location: 'Austin, TX',
    adoptionFee: 140,
    description:
      'Energetic and smart Border Collie who knows basic commands and thrives with an active adopter.',
    ownerName: 'HappyTails Shelter',
    ownerEmail: 'shelter@happytails-adopt.org',
    status: 'available',
  },
  {
    name: 'Daisy',
    species: 'Dog',
    breed: 'Pembroke Welsh Corgi',
    age: 4,
    gender: 'Female',
    imageUrl: 'https://images.unsplash.com/photo-1612536057832-2ff7ead58194?auto=format&fit=crop&w=800&q=80',
    healthStatus: 'Healthy',
    vaccinationStatus: 'Fully Vaccinated',
    location: 'Denver, CO',
    adoptionFee: 110,
    description:
      'Calm, affectionate Corgi who walks well on a leash and gets along peacefully with other dogs.',
    ownerName: 'HappyTails Shelter',
    ownerEmail: 'shelter@happytails-adopt.org',
    status: 'available',
  },
  {
    name: 'Luna',
    species: 'Cat',
    breed: 'Domestic Shorthair',
    age: 2,
    gender: 'Female',
    imageUrl: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=800&q=80',
    healthStatus: 'Healthy',
    vaccinationStatus: 'Fully Vaccinated',
    location: 'Chicago, IL',
    adoptionFee: 65,
    description:
      'Gentle indoor cat who loves sunny windowsills, feather wand toys, and quiet evenings.',
    ownerName: 'HappyTails Shelter',
    ownerEmail: 'shelter@happytails-adopt.org',
    status: 'available',
  },
  {
    name: 'Oliver',
    species: 'Cat',
    breed: 'British Shorthair',
    age: 3,
    gender: 'Male',
    imageUrl: 'https://images.unsplash.com/photo-1573865526739-10659fec78a5?auto=format&fit=crop&w=800&q=80',
    healthStatus: 'Healthy',
    vaccinationStatus: 'Fully Vaccinated',
    location: 'Boston, MA',
    adoptionFee: 85,
    description:
      'Easygoing tabby who enjoys chin scratches and adapts quickly to apartment living.',
    ownerName: 'HappyTails Shelter',
    ownerEmail: 'shelter@happytails-adopt.org',
    status: 'available',
  },
  {
    name: 'Milo',
    species: 'Cat',
    breed: 'Siamese Mix',
    age: 1,
    gender: 'Male',
    imageUrl: 'https://images.unsplash.com/photo-1513245543132-31f507417b26?auto=format&fit=crop&w=800&q=80',
    healthStatus: 'Healthy',
    vaccinationStatus: 'Partially Vaccinated',
    location: 'San Diego, CA',
    adoptionFee: 70,
    description:
      'Playful young Siamese mix who loves climbing cat trees and greeting visitors at the door.',
    ownerName: 'HappyTails Shelter',
    ownerEmail: 'shelter@happytails-adopt.org',
    status: 'available',
  },
  {
    name: 'Kiwi',
    species: 'Bird',
    breed: 'Budgerigar',
    age: 1,
    gender: 'Female',
    imageUrl: 'https://images.unsplash.com/photo-1552728089-57bdde30beb3?auto=format&fit=crop&w=800&q=80',
    healthStatus: 'Healthy',
    vaccinationStatus: 'Vet Checked',
    location: 'Phoenix, AZ',
    adoptionFee: 35,
    description:
      'Cheerful budgie who whistles softly in the morning and enjoys fresh leafy greens.',
    ownerName: 'HappyTails Shelter',
    ownerEmail: 'shelter@happytails-adopt.org',
    status: 'available',
  },
  {
    name: 'Pip',
    species: 'Bird',
    breed: 'Cockatiel',
    age: 2,
    gender: 'Male',
    imageUrl: 'https://images.unsplash.com/photo-1522926193341-e9ffd686c60f?auto=format&fit=crop&w=800&q=80',
    healthStatus: 'Healthy',
    vaccinationStatus: 'Vet Checked',
    location: 'Portland, OR',
    adoptionFee: 50,
    description:
      'Hand-tamed cockatiel who steps onto a finger calmly and loves shoulder perches.',
    ownerName: 'HappyTails Shelter',
    ownerEmail: 'shelter@happytails-adopt.org',
    status: 'available',
  },
  {
    name: 'Clover',
    species: 'Rabbit',
    breed: 'Holland Lop',
    age: 1,
    gender: 'Female',
    imageUrl: 'https://images.unsplash.com/photo-1585110396000-c9ffd4e4b308?auto=format&fit=crop&w=800&q=80',
    healthStatus: 'Healthy',
    vaccinationStatus: 'Fully Vaccinated',
    location: 'Minneapolis, MN',
    adoptionFee: 45,
    description:
      'Litter-trained Holland Lop rabbit who enjoys timothy hay, cardboard tunnels, and gentle petting.',
    ownerName: 'HappyTails Shelter',
    ownerEmail: 'shelter@happytails-adopt.org',
    status: 'available',
  },
  {
    name: 'Bramble',
    species: 'Rabbit',
    breed: 'Mini Rex',
    age: 2.5,
    gender: 'Male',
    imageUrl: 'https://images.unsplash.com/photo-1535241749838-299277b6305f?auto=format&fit=crop&w=800&q=80',
    healthStatus: 'Healthy',
    vaccinationStatus: 'Fully Vaccinated',
    location: 'Madison, WI',
    adoptionFee: 40,
    description:
      'Velvety Mini Rex rabbit with a calm temperament, ideal for a quiet indoor home.',
    ownerName: 'HappyTails Shelter',
    ownerEmail: 'shelter@happytails-adopt.org',
    status: 'available',
  },
  {
    name: 'Peanut',
    species: 'Other',
    breed: 'American Guinea Pig',
    age: 1,
    gender: 'Male',
    imageUrl: 'https://images.unsplash.com/photo-1548767797-d8c844163c4c?auto=format&fit=crop&w=800&q=80',
    healthStatus: 'Healthy',
    vaccinationStatus: 'Vet Checked',
    location: 'Columbus, OH',
    adoptionFee: 30,
    description:
      'Social guinea pig who squeaks happily when he hears fresh bell peppers and romaine lettuce.',
    ownerName: 'HappyTails Shelter',
    ownerEmail: 'shelter@happytails-adopt.org',
    status: 'available',
  },
];

async function seedPets() {
  const force = process.argv.includes('--force');
  await connectDB();
  const { petsCollection } = await getCollections();

  const existingCount = await petsCollection.countDocuments();
  if (existingCount > 0 && !force) {
    console.log(`Database already has ${existingCount} pets. Pass --force to reseed.`);
    process.exit(0);
  }

  if (force) {
    await petsCollection.deleteMany({});
  }

  const now = new Date();
  const docs = SAMPLE_PETS.map((pet, idx) => ({
    ...pet,
    createdAt: new Date(now.getTime() - idx * 60 * 60 * 1000),
    updatedAt: now,
  }));

  const result = await petsCollection.insertMany(docs);
  console.log(`Seeded ${result.insertedCount} pets into MongoDB.`);
  process.exit(0);
}

seedPets().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
