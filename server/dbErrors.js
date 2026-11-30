export function handleDatabaseError(error, res, next) {
  if (error.name === 'ValidationError') {
    return res.status(400).json({
      error: 'Validation failed',
      details: Object.values(error.errors).map(
        fieldError => fieldError.message
      )
    });
  }

  if (error.name === 'CastError') {
    return res.status(400).json({
      error: `Invalid value for ${error.path}`
    });
  }

  if (error.code === 11000) {
    return res.status(409).json({
      error: 'A record with these values already exists'
    });
  }

  return next(error);
}