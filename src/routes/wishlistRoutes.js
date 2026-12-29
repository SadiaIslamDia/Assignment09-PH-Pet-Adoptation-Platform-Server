const express = require('express');
const { ObjectId } = require('mongodb');
const { getCollections } = require('../config/db');
const verifyToken = require('../middleware/verifyToken');

const router = express.Router();

/**
 * GET /api/wishlist
 * Returns the logged-in user's wishlisted pets.
 */
router.get('/', verifyToken, async (req, res, next) => {
  try {
    const { wishlistsCollection, petsCollection } = await getCollections();
    const items = await wishlistsCollection
      .find({ userEmail: req.user.email })
      .sort({ createdAt: -1 })
      .toArray();

    const petIds = items.map((item) => item.petId);
    const pets = petIds.length
      ? await petsCollection.find({ _id: { $in: petIds } }).toArray()
      : [];
    const petMap = new Map(pets.map((p) => [p._id.toString(), p]));

    const wishlistedPets = items
      .map((item) => petMap.get(item.petId.toString()))
      .filter(Boolean);

    res.json({ pets: wishlistedPets });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/wishlist
 * Saves a pet to the user's wishlist (idempotent).
 */
router.post('/', verifyToken, async (req, res, next) => {
  try {
    const { petId } = req.body;
    if (!petId || !ObjectId.isValid(petId)) {
      return res.status(400).json({ message: 'Valid petId is required' });
    }

    const { petsCollection, wishlistsCollection } = await getCollections();
    const petObjectId = new ObjectId(petId);
    const pet = await petsCollection.findOne({ _id: petObjectId });

    if (!pet) {
      return res.status(404).json({ message: 'Pet not found' });
    }

    await wishlistsCollection.updateOne(
      { userEmail: req.user.email, petId: petObjectId },
      { $setOnInsert: { userEmail: req.user.email, petId: petObjectId, createdAt: new Date() } },
      { upsert: true }
    );

    res.status(201).json({ message: 'Added to wishlist' });
  } catch (error) {
    next(error);
  }
});

/**
 * DELETE /api/wishlist/:petId
 * Removes a pet from the user's wishlist.
 */
router.delete('/:petId', verifyToken, async (req, res, next) => {
  try {
    const { petId } = req.params;
    if (!ObjectId.isValid(petId)) {
      return res.status(400).json({ message: 'Invalid pet ID' });
    }

    const { wishlistsCollection } = await getCollections();
    await wishlistsCollection.deleteOne({
      userEmail: req.user.email,
      petId: new ObjectId(petId),
    });

    res.json({ message: 'Removed from wishlist' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
