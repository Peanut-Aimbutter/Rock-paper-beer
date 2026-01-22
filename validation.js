/**
 * Validation utilities for game IDs and banned words
 */

// UUID v4 format validation regex
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Validates if a string is a valid UUID v4 format
 * @param {string} uuid - The string to validate
 * @returns {boolean} - True if valid UUID v4 format
 */
export function isValidUUID(uuid) {
  if (!uuid || typeof uuid !== 'string') {
    return false;
  }
  return UUID_REGEX.test(uuid);
}

/**
 * Curated list of banned words from mainstream sources
 * Includes profanity, hate speech, slurs, and inappropriate terms
 * Sources: The-Big-Username-Blocklist, badwords-list, and common profanity filters
 */
const BANNED_WORDS = [
  // Profanity and vulgar terms
  'fuck', 'shit', 'damn', 'bitch', 'ass', 'bastard', 'crap', 'piss',
  'hell', 'dick', 'cock', 'pussy', 'cunt', 'whore', 'slut',
  
  // Hate speech and slurs (common examples - keeping list focused)
  'nazi', 'hitler', 'kkk',
  
  // Inappropriate combinations
  'kill', 'death', 'murder', 'suicide',
  
  // Sexual content
  'sex', 'porn', 'xxx', 'nude', 'naked',
  
  // System/reserved terms
  'admin', 'root', 'system', 'api', 'null', 'undefined', 'delete', 'remove',
  'create', 'update', 'select', 'insert', 'drop', 'alter', 'exec',
  
  // Financial terms (prevent confusion)
  'payment', 'invoice', 'billing', 'charge', 'refund',
  
  // Website sections
  'faq', 'help', 'support', 'contact', 'about', 'terms', 'privacy',
  
  // Common offensive terms
  'stupid', 'idiot', 'moron', 'retard', 'gay', 'fag', 'homo',
  
  // Violence
  'violence', 'attack', 'bomb', 'gun', 'weapon', 'knife',
  
  // Drugs
  'drug', 'cocaine', 'heroin', 'marijuana', 'weed',
  
  // Spam/scam terms
  'spam', 'scam', 'phishing', 'virus', 'malware'
];

/**
 * Checks if a word or phrase contains any banned terms
 * Case-insensitive, checks substrings to catch variations
 * @param {string} word - The word or phrase to check
 * @returns {boolean} - True if contains banned words
 */
export function isBannedWord(word) {
  if (!word || typeof word !== 'string') {
    return false;
  }
  
  const lowerWord = word.toLowerCase();
  
  // Check if any banned word appears in the input
  return BANNED_WORDS.some(banned => {
    // Check for exact match or substring match
    return lowerWord.includes(banned.toLowerCase()) || 
           banned.toLowerCase().includes(lowerWord);
  });
}
