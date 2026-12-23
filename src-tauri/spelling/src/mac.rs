//! Dictionaries of macOS. It has those of many languages, whether or not a person speaks them.

#![allow(unsafe_code)]

use objc2::rc::Retained;
use objc2_app_kit::NSSpellChecker;
use objc2_foundation::{NSLocale, NSRange, NSString};

use crate::alphabet::{chosen, language};
use crate::shelf::{Dictionary, Mistake, Shelf};
use crate::Failure;

/// Languages that are looked up besides those of the person.
const USUAL: [&str; 2] = ["en", "ru"];

/// Those of the words that are misspelt. Call it in the main thread: macOS asks for it.
///
/// # Errors
///
/// There are none.
pub fn mistakes(words: &[String]) -> Result<Vec<Mistake>, Failure> {
    shelf().mistakes(words)
}

/// A dictionary of one language.
struct Checker {
    all: Retained<NSSpellChecker>,
    language: Retained<NSString>,
}

impl Dictionary for Checker {
    fn holds(&self, word: &str) -> Result<bool, Failure> {
        // SAFETY: the strings are alive, and macOS writes nothing into the count it is not given.
        let wrong = unsafe {
            self.all
                .checkSpellingOfString_startingAt_language_wrap_inSpellDocumentWithTag_wordCount(
                    &NSString::from_str(word),
                    0,
                    Some(&self.language),
                    false,
                    0,
                    std::ptr::null_mut(),
                )
        };
        Ok(wrong.length == 0)
    }

    fn better(&self, word: &str) -> Result<Vec<String>, Failure> {
        let word = NSString::from_str(word);
        let whole = NSRange::new(0, word.length());
        Ok(self
            .all
            .guessesForWordRange_inString_language_inSpellDocumentWithTag(
                whole,
                &word,
                Some(&self.language),
                0,
            )
            .map_or_default(|guesses| guesses.iter().map(|guess| guess.to_string()).collect()))
    }
}

/// Dictionaries of the languages the person speaks, and of the usual ones.
fn shelf() -> Shelf<Checker> {
    let all = NSSpellChecker::sharedSpellChecker();
    let wishes: Vec<String> = NSLocale::preferredLanguages()
        .iter()
        .map(|tag| tag.to_string())
        .flat_map(|tag| [tag.replace('-', "_"), language(&tag).to_owned()])
        .chain(USUAL.map(str::to_owned))
        .collect();
    let tags: Vec<String> = all
        .availableLanguages()
        .iter()
        .map(|tag| tag.to_string())
        .filter(|tag| wishes.iter().any(|wish| language(wish) == language(tag)))
        .collect();
    Shelf::new(
        chosen(&tags, &wishes)
            .into_iter()
            .map(|tag| {
                let language = NSString::from_str(&tag);
                let all = all.clone();
                (tag, Checker { all, language })
            })
            .collect(),
    )
}

#[cfg(test)]
mod tests {
    use super::mistakes;

    #[test]
    fn leaves_right_word_alone() {
        assert_eq!(mistakes(&["world".to_owned()]).unwrap().len(), 0);
    }

    #[test]
    fn finds_misspelt_word() {
        assert_eq!(
            mistakes(&["wrold".to_owned()]).unwrap()[0].better[0],
            "world"
        );
    }
}
