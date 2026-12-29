const express = require('express');
const { ObjectId } = require('mongodb');
const { getCollections } = require('../config/db');
const verifyToken = require('../middleware/verifyToken');
const escapeRegex = require('../utils/escapeRegex');

const router = express.Router();

const SORT_OPTIONS = {
  newest: { createdAt: -1 },
  fee_asc: { adoptionFee: 1, createdAt: -1 },
  fee_desc: { adoptionFee: -1, createdAt: -1 },
  age_asc: { age: 1, createdAt: -1 },
  age_desc: { age: -1, createdAt: -1 },
};

function parsePetPayload(body) {
  const name = body.name?.trim();
  const species = body.species?.trim();
  const breed = body.breed?.trim();
  const gender = body.gender?.trim();
  const imageUrl = body.imageUrl?.trim();
  const healthStatus = body.healthStatus?.trim();
  const vaccinationStatus = body.vaccinationStatus?.trim();
  const location = body.location?.trim();
  const description = body.description?.trim();
  const age = Number(body.age);
  const adoptionFee = Number(body.adoptionFee);

  if (
    !name ||
    !species ||
    !breed ||
    !gender ||
    !imageUrl ||
    !healthStatus ||
    !vaccinationStatus ||
    !location ||
    !description
  ) {
    return { error: 'All pet fields are required' };
  }

  if (!Number.isFinite(age) || age < 0) {
    return { error: 'Age must be a valid non-negative number' };
  }

  if (!Number.isFinite(adoptionFee) || adoptionFee < 0) {
    return { error: 'Adoption fee must be a valid non-negative number' };
  }

  return {
    data: {
      name,
      species,
      breed,
      age,
      gender,
      imageUrl,
      healthStatus,
      vaccinationStatus,
      location,
      adoptionFee,
      description,
    },
  };
}

/**
 * GET /api/pets
 * Public list with server-side search ($regex), species filter ($in), and sorting.
 */
router.get('/', async (req, res, next) => {
  try {
    const { petsCollection } = await getCollections();
    const { search, species, sort = 'newest', status, limit } = req.query;

    const query = {};

    if (search && search.trim()) {
      query.name = { $regex: escapeRegex(search.trim()), $options: 'i' };
    }

    if (species) {
      const speciesList = Array.isArray(species)
        ? species.flatMap((s) => s.split(','))
        : String(species).split(',');
      const cleaned = speciesList.map((s) => s.trim()).filter(Boolean);
      if (cleaned.length > 0) {
        query.species = { $in: cleaned };
      }
    }

    if (status && ['available', 'adopted'].includes(status)) {
      query.status = status;
    }

    const sortStage = SORT_OPTIONS[sort] || SORT_OPTIONS.newest;
    let cursor = petsCollection.find(query).sort(sortStage);

    const parsedLimit = Number(limit);
    if (Number.isInteger(parsedLimit) && parsedLimit > 0) {
      cursor = cursor.limit(parsedLimit);
    }

    const pets = await cursor.toArray();
    res.json({ pets });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/pets/mine
 * Returns the logged-in owner's pet listings and summary stats.
 */
router.get('/mine', verifyToken, async (req, res, next) => {
  try {
    const { petsCollection } = await getCollections();
    const pets = await petsCollection
      .find({ ownerEmail: req.user.email })
      .sort({ createdAt: -1 })
      .toArray();

    const available = pets.filter((pet) => pet.status === 'available').length;
    const adopted = pets.filter((pet) => pet.status === 'adopted').length;

    res.json({
      pets,
      stats: {
        total: pets.length,
        available,
        adopted,
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/pets/:id
 * Private route for viewing full pet details.
 */
router.get('/:id', verifyToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid pet ID' });
    }

    const { petsCollection } = await getCollections();
    const pet = await petsCollection.findOne({ _id: new ObjectId(id) });

    if (!pet) {
      return res.status(404).json({ message: 'Pet not found' });
    }

    res.json({ pet });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/pets
 * Creates a new pet listing owned by the authenticated user.
 */
router.post('/', verifyToken, async (req, res, next) => {
  try {
    const parsed = parsePetPayload(req.body);
    if (parsed.error) {
      return res.status(400).json({ message: parsed.error });
    }

    const { petsCollection } = await getCollections();
    const now = new Date();
    const newPet = {
      ...parsed.data,
      ownerEmail: req.user.email,
      ownerName: req.user.name || '',
      status: 'available',
      createdAt: now,
      updatedAt: now,
    };

    const result = await petsCollection.insertOne(newPet);
    res.status(201).json({ pet: { ...newPet, _id: result.insertedId } });
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /api/pets/:id
 * Updates a pet listing (owner only).
 */
router.patch('/:id', verifyToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid pet ID' });
    }

    const parsed = parsePetPayload(req.body);
    if (parsed.error) {
      return res.status(400).json({ message: parsed.error });
    }

    const { petsCollection } = await getCollections();
    const existing = await petsCollection.findOne({ _id: new ObjectId(id) });

    if (!existing) {
      return res.status(404).json({ message: 'Pet not found' });
    }

    if (existing.ownerEmail !== req.user.email) {
      return res.status(403).json({ message: 'Forbidden: you do not own this listing' });
    }

    const updated = await petsCollection.findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: { ...parsed.data, updatedAt: new Date() } },
      { returnDocument: 'after' }
    );

    res.json({ pet: updated });
  } catch (error) {
    next(error);
  }
});

/**
 * DELETE /api/pets/:id
 * Deletes a pet listing and cleans up its adoption requests and wishlist entries.
 */
router.delete('/:id', verifyToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid pet ID' });
    }

    const { petsCollection, requestsCollection, wishlistsCollection } =
      await getCollections();
    const petObjectId = new ObjectId(id);
    const existing = await petsCollection.findOne({ _id: petObjectId });

    if (!existing) {
      return res.status(404).json({ message: 'Pet not found' });
    }

    if (existing.ownerEmail !== req.user.email) {
      return res.status(403).json({ message: 'Forbidden: you do not own this listing' });
    }

    await petsCollection.deleteOne({ _id: petObjectId });
    await requestsCollection.deleteMany({ petId: petObjectId });
    await wishlistsCollection.deleteMany({ petId: petObjectId });

    res.json({ message: 'Pet listing deleted' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
