// src/lib/utils/safe-fetch.js

/**
 * Wraps a promise (e.g., Supabase query) to always return a tuple [data, error].
 * Similar to Go / Rust error handling pattern.
 *
 * @param {Promise} promise - The promise to execute (typically a Supabase query)
 * @returns {Promise<[any, null] | [null, Error]>} - Tuple of [data, error]
 *
 * @example
 * const [orders, error] = await safeFetch(supabase.from('orders').select('*'));
 * if (error) {
 *   console.error('Failed to fetch orders:', error);
 *   return;
 * }
 * // use orders here
 */
export async function safeFetch(promise) {
  try {
    const result = await promise;
    return [result, null];
  } catch (error) {
    console.error('API Error:', error);
    return [null, error];
  }
}