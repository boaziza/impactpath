// Wraps an async Express handler so rejected promises reach next(err)
// instead of crashing the process or hanging the request.
export const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
