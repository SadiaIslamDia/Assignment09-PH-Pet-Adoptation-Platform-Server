const express = require('express');
const { ObjectId } = require('mongodb');
const { getCollections } = require('../config/db');
const verifyToken = require('../middleware/verifyToken');

const router = express.Router();

function isPastDate(dateString) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
    return true;
  }
  const today = new Date().toISOString().slice(0, 10);
  return dateString < today;
}

/**
 * POST /api/requests
 * Submits a pending adoption request with server-side rule enforcement.
 */
router.post('/', verifyToken, async (req, res, next) => {
  try {
    const { petId, pickupDate, message } = req.body;

    if (!petId || !ObjectId.isValid(petId)) {
      return res.status(400).json({ message: 'Valid petId is required' });
    }

    if (!pickupDate || isPastDate(pickupDate)) {
      return res.status(400).json({ message: 'Pickup date cannot be in the past' });
    }

    const trimmedMessage = message?.trim();
    if (!trimmedMessage) {
      return res.status(400).json({ message: 'Message is required' });
    }

    const { petsCollection, requestsCollection } = await getCollections();
    const petObjectId = new ObjectId(petId);
    const pet = await petsCollection.findOne({ _id: petObjectId });

    if (!pet) {
      return res.status(404).json({ message: 'Pet not found' });
    }

    if (pet.ownerEmail === req.user.email) {
      return res
        .status(400)
        .json({ message: 'You cannot request to adopt your own pet' });
    }

    if (pet.status !== 'available') {
      return res.status(400).json({ message: 'This pet has already been adopted' });
    }

    const existingPending = await requestsCollection.findOne({
      petId: petObjectId,
      requesterEmail: req.user.email,
      status: 'pending',
    });

    if (existingPending) {
      return res
        .status(409)
        .json({ message: 'You already have a pending request for this pet' });
    }

    const now = new Date();
    const newRequest = {
      petId: petObjectId,
      petName: pet.name,
      ownerEmail: pet.ownerEmail,
      requesterName: req.user.name || req.user.email,
      requesterEmail: req.user.email,
      pickupDate,
      message: trimmedMessage,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    };

    const result = await requestsCollection.insertOne(newRequest);
    res.status(201).json({ request: { ...newRequest, _id: result.insertedId } });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/requests/mine
 * Returns all adoption requests submitted by the logged-in user.
 */
router.get('/mine', verifyToken, async (req, res, next) => {
  try {
    const { requestsCollection, petsCollection } = await getCollections();
    const requests = await requestsCollection
      .find({ requesterEmail: req.user.email })
      .sort({ createdAt: -1 })
      .toArray();

    const petIds = [...new Set(requests.map((r) => r.petId))];
    const pets = petIds.length
      ? await petsCollection.find({ _id: { $in: petIds } }).toArray()
      : [];
    const petMap = new Map(pets.map((p) => [p._id.toString(), p]));

    const enriched = requests.map((reqDoc) => {
      const pet = petMap.get(reqDoc.petId.toString());
      return {
        ...reqDoc,
        petImage: pet?.imageUrl || '',
        petStatus: pet?.status || 'unavailable',
      };
    });

    res.json({ requests: enriched });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/requests/pet/:petId
 * Owner-only: returns all adoption requests for a specific pet.
 */
router.get('/pet/:petId', verifyToken, async (req, res, next) => {
  try {
    const { petId } = req.params;
    if (!ObjectId.isValid(petId)) {
      return res.status(400).json({ message: 'Invalid pet ID' });
    }

    const { petsCollection, requestsCollection } = await getCollections();
    const petObjectId = new ObjectId(petId);
    const pet = await petsCollection.findOne({ _id: petObjectId });

    if (!pet) {
      return res.status(404).json({ message: 'Pet not found' });
    }

    if (pet.ownerEmail !== req.user.email) {
      return res.status(403).json({ message: 'Forbidden: you do not own this pet' });
    }

    const requests = await requestsCollection
      .find({ petId: petObjectId })
      .sort({ createdAt: -1 })
      .toArray();

    res.json({ requests });
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /api/requests/:id/approve
 * Owner-only: atomically marks the pet adopted, approves this request,
 * and rejects all other pending requests for the same pet.
 */
router.patch('/:id/approve', verifyToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid request ID' });
    }

    const { petsCollection, requestsCollection } = await getCollections();
    const requestObjectId = new ObjectId(id);
    const request = await requestsCollection.findOne({ _id: requestObjectId });

    if (!request) {
      return res.status(404).json({ message: 'Request not found' });
    }

    const pet = await petsCollection.findOne({ _id: request.petId });
    if (!pet) {
      return res.status(404).json({ message: 'Pet not found' });
    }

    if (pet.ownerEmail !== req.user.email) {
      return res.status(403).json({ message: 'Forbidden: only the pet owner can approve' });
    }

    if (request.status !== 'pending') {
      return res.status(400).json({ message: 'Only pending requests can be approved' });
    }

    // Atomic check-and-set so two simultaneous approvals cannot both succeed
    const updatedPet = await petsCollection.findOneAndUpdate(
      { _id: request.petId, status: 'available' },
      { $set: { status: 'adopted', updatedAt: new Date() } },
      { returnDocument: 'after' }
    );

    if (!updatedPet) {
      return res.status(409).json({ message: 'This pet has already been adopted' });
    }

    const now = new Date();
    const updatedRequest = await requestsCollection.findOneAndUpdate(
      { _id: requestObjectId },
      { $set: { status: 'approved', updatedAt: now } },
      { returnDocument: 'after' }
    );

    await requestsCollection.updateMany(
      {
        petId: request.petId,
        _id: { $ne: requestObjectId },
        status: 'pending',
      },
      { $set: { status: 'rejected', updatedAt: now } }
    );

    res.json({ request: updatedRequest, pet: updatedPet });
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /api/requests/:id/reject
 * Owner-only: rejects a pending adoption request.
 */
router.patch('/:id/reject', verifyToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid request ID' });
    }

    const { petsCollection, requestsCollection } = await getCollections();
    const requestObjectId = new ObjectId(id);
    const request = await requestsCollection.findOne({ _id: requestObjectId });

    if (!request) {
      return res.status(404).json({ message: 'Request not found' });
    }

    const pet = await petsCollection.findOne({ _id: request.petId });
    if (!pet) {
      return res.status(404).json({ message: 'Pet not found' });
    }

    if (pet.ownerEmail !== req.user.email) {
      return res.status(403).json({ message: 'Forbidden: only the pet owner can reject' });
    }

    if (request.status !== 'pending') {
      return res.status(400).json({ message: 'Only pending requests can be rejected' });
    }

    const updatedRequest = await requestsCollection.findOneAndUpdate(
      { _id: requestObjectId },
      { $set: { status: 'rejected', updatedAt: new Date() } },
      { returnDocument: 'after' }
    );

    res.json({ request: updatedRequest });
  } catch (error) {
    next(error);
  }
});

/**
 * DELETE /api/requests/:id
 * Requester-only: cancels (deletes) the request.
 * If the request was approved, sets the pet back to available.
 */
router.delete('/:id', verifyToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid request ID' });
    }

    const { petsCollection, requestsCollection } = await getCollections();
    const requestObjectId = new ObjectId(id);
    const request = await requestsCollection.findOne({ _id: requestObjectId });

    if (!request) {
      return res.status(404).json({ message: 'Request not found' });
    }

    if (request.requesterEmail !== req.user.email) {
      return res.status(403).json({ message: 'Forbidden: you can only cancel your own request' });
    }

    await requestsCollection.deleteOne({ _id: requestObjectId });

    if (request.status === 'approved') {
      await petsCollection.updateOne(
        { _id: request.petId },
        { $set: { status: 'available', updatedAt: new Date() } }
      );
    }

    res.json({ message: 'Adoption request cancelled' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
