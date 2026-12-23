//! Alphabets, by which a word finds its dictionaries.

/// Languages with dictionaries, by the alphabets they are written in. A dictionary of another
/// alphabet would call every word wrong.
const LANGUAGES: [(Alphabet, &str); 4] = [
    (
        Alphabet::Latin,
        "af az bs ca cs cy da de en eo es et eu fi fr ga gl hr hu id is it lt lv ms nb nl nn no pl \
         pt ro sk sl sq sv sw tr vi",
    ),
    (Alphabet::Cyrillic, "ba be bg kk ky mk mn ru sr tg tt uk"),
    (Alphabet::Greek, "el"),
    (Alphabet::Hebrew, "he"),
];

/// Letters a language is written with.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Alphabet {
    Latin,
    Greek,
    Cyrillic,
    Hebrew,
}

impl Alphabet {
    /// The alphabet of the word. Nothing if there are no dictionaries for it. A Latin letter among
    /// others is a slip of the keyboard: some of them look the same.
    pub fn of(word: &str) -> Option<Alphabet> {
        let all: Vec<Alphabet> = word.chars().filter_map(Alphabet::letter).collect();
        all.iter()
            .copied()
            .find(|alphabet| *alphabet != Alphabet::Latin)
            .or_else(|| all.first().copied())
    }

    /// The alphabet of the language with the tag, such as `ru-RU` or `en_GB`.
    pub fn written(tag: &str) -> Option<Alphabet> {
        let own = language(tag);
        LANGUAGES
            .into_iter()
            .find(|(_, tags)| tags.split(' ').any(|one| one == own))
            .map(|(alphabet, _)| {
                if tag.contains("Latn") {
                    Alphabet::Latin
                } else {
                    alphabet
                }
            })
    }

    fn letter(letter: char) -> Option<Alphabet> {
        match u32::from(letter) {
            0x41..=0x5a | 0x61..=0x7a | 0xc0..=0x24f => Some(Alphabet::Latin),
            0x370..=0x3ff => Some(Alphabet::Greek),
            0x400..=0x52f => Some(Alphabet::Cyrillic),
            0x590..=0x5ff => Some(Alphabet::Hebrew),
            _ => None,
        }
    }
}

/// Whether the word can be in the language with the tag: a Kazakh word has letters that Russian does
/// not, and a German one letters that English does not.
pub fn writes(tag: &str, word: &str) -> bool {
    Alphabet::of(word).is_some()
        && Alphabet::written(tag) == Alphabet::of(word)
        && match language(tag) {
            "ru" => word.chars().all(|letter| {
                letter.is_ascii() || matches!(letter, 'а'..='я' | 'А'..='Я' | 'ё' | 'Ё' | '’')
            }),
            "en" => word
                .chars()
                .all(|letter| letter.is_ascii() || letter == '’'),
            _ => true,
        }
}

/// The language of the tag without its country.
pub fn language(tag: &str) -> &str {
    tag.split(['-', '_']).next().unwrap_or(tag)
}

/// One dictionary for every language: of the tags that the system has, the one that is wished for,
/// or else the first.
pub fn chosen(tags: &[String], wishes: &[String]) -> Vec<String> {
    let mut all: Vec<&String> = tags
        .iter()
        .filter(|tag| Alphabet::written(tag).is_some())
        .collect();
    all.sort_by_key(|tag| {
        wishes
            .iter()
            .position(|wish| wish == *tag)
            .unwrap_or(wishes.len())
    });
    let mut one: Vec<String> = Vec::new();
    for tag in all {
        if one.iter().all(|other| language(other) != language(tag)) {
            one.push(tag.clone());
        }
    }
    one
}

#[cfg(test)]
mod tests {
    use super::{chosen, writes, Alphabet};

    fn tags(list: &str) -> Vec<String> {
        list.split(' ').map(str::to_owned).collect()
    }

    #[test]
    fn knows_russian_word() {
        assert_eq!(Alphabet::of("ёлка"), Some(Alphabet::Cyrillic));
    }

    #[test]
    fn knows_word_with_umlaut() {
        assert_eq!(Alphabet::of("über"), Some(Alphabet::Latin));
    }

    #[test]
    fn knows_russian_word_with_latin_letter() {
        assert_eq!(Alphabet::of("Pусский"), Some(Alphabet::Cyrillic));
    }

    #[test]
    fn takes_russian_word_for_russian() {
        assert!(writes("ru-RU", "Ёлка"));
    }

    #[test]
    fn does_not_take_kazakh_word_for_russian() {
        assert!(!writes("ru-RU", "қазақша"));
    }

    #[test]
    fn does_not_take_german_word_for_english() {
        assert!(!writes("en-US", "über"));
    }

    #[test]
    fn has_no_alphabet_for_hieroglyphs() {
        assert_eq!(Alphabet::of("漢字"), None);
    }

    #[test]
    fn knows_language_with_country() {
        assert_eq!(Alphabet::written("ru-RU"), Some(Alphabet::Cyrillic));
    }

    #[test]
    fn knows_language_as_mac_writes_it() {
        assert_eq!(Alphabet::written("en_GB"), Some(Alphabet::Latin));
    }

    #[test]
    fn knows_serbian_in_latin_letters() {
        assert_eq!(Alphabet::written("sr-Latn-RS"), Some(Alphabet::Latin));
    }

    #[test]
    fn does_not_take_hindi_for_latin() {
        assert_eq!(Alphabet::written("hi-IN"), None);
    }

    #[test]
    fn chooses_one_country_for_language() {
        assert_eq!(chosen(&tags("en-CA en-US ru-RU"), &[]), tags("en-CA ru-RU"));
    }

    #[test]
    fn chooses_country_that_is_wished_for() {
        assert_eq!(
            chosen(&tags("en-CA en-US ru-RU"), &tags("ru-RU en-US")),
            tags("ru-RU en-US")
        );
    }
}
