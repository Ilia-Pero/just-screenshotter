//! Dictionaries of several languages together.

use serde::Serialize;

use crate::alphabet::writes;
use crate::Failure;

/// How many better words are enough.
const ENOUGH: usize = 5;

/// A dictionary of one language.
pub trait Dictionary {
    /// Whether the word is written so.
    ///
    /// # Errors
    ///
    /// The system does not answer.
    fn holds(&self, word: &str) -> Result<bool, Failure>;

    /// Words that a misspelt one may have been meant to be, the likeliest first.
    ///
    /// # Errors
    ///
    /// The system does not answer.
    fn better(&self, word: &str) -> Result<Vec<String>, Failure>;
}

/// A misspelt word, and the words it may have been meant to be, the likeliest first.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct Mistake {
    pub word: String,
    pub better: Vec<String>,
}

/// Dictionaries, each with the tag of its language, such as `ru-RU`.
pub struct Shelf<D> {
    dictionaries: Vec<(String, D)>,
}

impl<D: Dictionary> Shelf<D> {
    #[must_use]
    pub fn new(dictionaries: Vec<(String, D)>) -> Shelf<D> {
        Shelf { dictionaries }
    }

    /// Those of the words that are misspelt.
    ///
    /// # Errors
    ///
    /// The system does not answer.
    pub fn mistakes(&self, words: &[String]) -> Result<Vec<Mistake>, Failure> {
        words
            .iter()
            .filter_map(|word| self.mistake(word).transpose())
            .collect()
    }

    /// A word is wrong if no dictionary that may know it has it. If there is no such dictionary,
    /// nobody can tell.
    fn mistake(&self, word: &str) -> Result<Option<Mistake>, Failure> {
        let own: Vec<&D> = self
            .dictionaries
            .iter()
            .filter(|(tag, _)| writes(tag, word))
            .map(|(_, dictionary)| dictionary)
            .collect();
        if own.is_empty() || held(&own, word)? {
            return Ok(None);
        }
        let mut better = Vec::new();
        for likely in swapped(word) {
            if held(&own, &likely)? {
                better.push(likely);
            }
        }
        for dictionary in own {
            better.extend(dictionary.better(word)?);
        }
        Ok(Some(Mistake {
            word: word.to_owned(),
            better: first(better),
        }))
    }
}

fn held<D: Dictionary>(dictionaries: &[&D], word: &str) -> Result<bool, Failure> {
    for dictionary in dictionaries {
        if dictionary.holds(word)? {
            return Ok(true);
        }
    }
    Ok(false)
}

/// The word with two letters next to each other swapped: this is how fingers err most often, and
/// systems do not always think of it.
fn swapped(word: &str) -> Vec<String> {
    let letters: Vec<char> = word.chars().collect();
    (1..letters.len())
        .filter(|at| letters[at - 1] != letters[*at])
        .map(|at| {
            let mut other = letters.clone();
            other.swap(at - 1, at);
            other.into_iter().collect()
        })
        .collect()
}

/// The first words of the list without repetitions.
fn first(words: Vec<String>) -> Vec<String> {
    let mut once: Vec<String> = Vec::new();
    for word in words {
        if once.len() < ENOUGH && !once.contains(&word) {
            once.push(word);
        }
    }
    once
}

#[cfg(test)]
mod tests {
    use super::{Dictionary, Mistake, Shelf};
    use crate::Failure;

    /// A dictionary of a few words. Instead of any other word it offers the same ones.
    struct Few(&'static str);

    impl Dictionary for Few {
        fn holds(&self, word: &str) -> Result<bool, Failure> {
            Ok(self.0.split(' ').any(|one| one == word))
        }

        fn better(&self, _: &str) -> Result<Vec<String>, Failure> {
            Ok(self.0.split(' ').map(str::to_owned).collect())
        }
    }

    fn shelf(dictionaries: &[(&str, &'static str)]) -> Shelf<Few> {
        Shelf::new(
            dictionaries
                .iter()
                .map(|(tag, words)| ((*tag).to_owned(), Few(words)))
                .collect(),
        )
    }

    fn mistakes(shelf: &Shelf<Few>, word: &str) -> Vec<Mistake> {
        shelf.mistakes(&[word.to_owned()]).unwrap()
    }

    #[test]
    fn finds_misspelt_word() {
        assert_eq!(
            mistakes(&shelf(&[("ru-RU", "привет")]), "превет"),
            [Mistake {
                word: "превет".to_owned(),
                better: vec!["привет".to_owned()],
            }]
        );
    }

    #[test]
    fn leaves_right_word_alone() {
        assert_eq!(mistakes(&shelf(&[("ru-RU", "привет")]), "привет").len(), 0);
    }

    #[test]
    fn does_not_ask_dictionary_of_another_alphabet() {
        assert_eq!(mistakes(&shelf(&[("ru-RU", "привет")]), "hello").len(), 0);
    }

    #[test]
    fn does_not_judge_word_without_known_alphabet() {
        assert_eq!(mistakes(&shelf(&[("ja-JP", "漢字")]), "漢").len(), 0);
    }

    #[test]
    fn takes_word_that_one_of_languages_has() {
        assert_eq!(
            mistakes(&shelf(&[("en-US", "house"), ("de-DE", "Haus")]), "Haus").len(),
            0
        );
    }

    #[test]
    fn thinks_of_swapped_letters_first() {
        assert_eq!(
            mistakes(&shelf(&[("en-US", "word would world")]), "wrold")[0].better[0],
            "world"
        );
    }

    #[test]
    fn does_not_offer_word_twice() {
        assert_eq!(
            mistakes(&shelf(&[("en-US", "world word")]), "wrold")[0].better,
            ["world", "word"]
        );
    }

    #[test]
    fn does_not_offer_too_much() {
        assert_eq!(
            mistakes(&shelf(&[("en-US", "a b c d e f g h")]), "zz")[0]
                .better
                .len(),
            5
        );
    }
}
