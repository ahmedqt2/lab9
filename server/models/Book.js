import mongoose from 'mongoose';
import { toJSON } from './toJSON.js';

const bookSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minLength: 1,
      maxLength: 100
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Author',
      required: true
    },
    year: {
      type: Number,
      required: true,
      min: 1000,
      max: new Date().getFullYear(),
      validate: {
        validator: Number.isInteger,
        message: 'Year must be an integer'
      }
    },
    genre: {
      type: String,
      enum: [
        'fiction',
        'non-fiction',
        'science',
        'history',
        'fantasy',
        'other'
      ],
      default: 'other'
    },
    read: {
      type: Boolean,
      default: false
    },
    rating: {
      type: Number,
      default: null,
      min: 1,
      max: 5,
      validate: {
        validator(value) {
          return value === null ||
            (Number.isInteger(value) && this.read === true);
        },
        message: 'Rating must be an integer and is only allowed for read books'
      }
    },
    tags: {
      type: [{
        type: String,
        required: true,
        trim: true,
        lowercase: true,
        minLength: 1,
        maxLength: 20
      }],
      default: [],
      validate: {
        validator(value) {
          return Array.isArray(value) && value.length <= 5;
        },
        message: 'A book can have at most 5 tags'
      }
    }
  },
  {
    timestamps: true,
    toJSON: { transform: toJSON }
  }
);

bookSchema.index(
  { owner: 1, title: 1, author: 1 },
  {
    unique: true,
    collation: { locale: 'en', strength: 2 }
  }
);

export const Book = mongoose.model('Book', bookSchema);