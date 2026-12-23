//! Dictionaries of Windows. It has those of the languages a person has added to the system.

#![allow(unsafe_code)]

use std::sync::{Mutex, PoisonError};
use std::thread;

use windows::core::{HSTRING, PWSTR};
use windows::Win32::Globalization::{
    GetUserPreferredUILanguages, ISpellChecker, ISpellCheckerFactory, SpellCheckerFactory,
    MUI_LANGUAGE_NAME,
};
use windows::Win32::System::Com::{
    CoCreateInstance, CoInitializeEx, CoTaskMemFree, CoUninitialize, IEnumString,
    CLSCTX_INPROC_SERVER, COINIT_MULTITHREADED,
};

use crate::alphabet::chosen;
use crate::shelf::{Dictionary, Mistake, Shelf};
use crate::Failure;

/// Countries whose spelling is meant if a person has not said otherwise.
const USUAL: [&str; 2] = ["en-US", "ru-RU"];

/// Texts are looked up one at a time: Windows does not begin a new talk while it ends another one.
static TURN: Mutex<()> = Mutex::new(());

/// Those of the words that are misspelt. The work is done in a thread of its own, which takes its
/// COM with it, so between texts nothing is left in memory.
///
/// # Errors
///
/// Windows does not answer.
pub fn mistakes(words: &[String]) -> Result<Vec<Mistake>, Failure> {
    let _turn = TURN.lock().unwrap_or_else(PoisonError::into_inner);
    let words = words.to_owned();
    thread::spawn(move || {
        // SAFETY: the thread is new, and COM is let go after the last object is.
        unsafe { CoInitializeEx(None, COINIT_MULTITHREADED) }.ok()?;
        let found = shelf()
            .map_err(Failure::from)
            .and_then(|shelf| shelf.mistakes(&words));
        // SAFETY: this pairs with the call above, and the dictionaries are gone by now.
        unsafe { CoUninitialize() };
        found
    })
    .join()
    .map_err(|_| "Asking Windows about words has crashed")?
}

/// A dictionary of one language.
struct Checker(ISpellChecker);

impl Dictionary for Checker {
    fn holds(&self, word: &str) -> Result<bool, Failure> {
        // SAFETY: the word lives until the call returns.
        let errors = unsafe { self.0.Check(&HSTRING::from(word)) }?;
        let mut error = None;
        // SAFETY: the place for the answer is alive. Without an error in it the word is right.
        let _ = unsafe { errors.Next(&raw mut error) };
        Ok(error.is_none())
    }

    fn better(&self, word: &str) -> Result<Vec<String>, Failure> {
        // SAFETY: the word lives until the call returns.
        Ok(listed(&unsafe { self.0.Suggest(&HSTRING::from(word)) }?))
    }
}

/// All dictionaries, one for every language. COM has to be ready in this thread.
fn shelf() -> windows::core::Result<Shelf<Checker>> {
    // SAFETY: COM is ready.
    let factory: ISpellCheckerFactory =
        unsafe { CoCreateInstance(&SpellCheckerFactory, None, CLSCTX_INPROC_SERVER) }?;
    // SAFETY: the factory is alive.
    let tags = listed(&unsafe { factory.SupportedLanguages() }?);
    let wishes: Vec<String> = spoken()
        .into_iter()
        .chain(USUAL.map(str::to_owned))
        .collect();
    chosen(&tags, &wishes)
        .into_iter()
        .map(|tag| {
            // SAFETY: the tag lives until the call returns.
            let checker = unsafe { factory.CreateSpellChecker(&HSTRING::from(&tag)) }?;
            Ok((tag, Checker(checker)))
        })
        .collect::<windows::core::Result<Vec<_>>>()
        .map(Shelf::new)
}

/// Languages in which Windows speaks to the person. Nothing if it does not tell.
fn spoken() -> Vec<String> {
    let mut count = 0;
    let mut size = 0;
    // SAFETY: without a place for the names Windows only tells how much room they need.
    let asked = unsafe {
        GetUserPreferredUILanguages(MUI_LANGUAGE_NAME, &raw mut count, None, &raw mut size)
    };
    let mut names = vec![0_u16; size as usize];
    if asked.is_err() || names.is_empty() {
        return Vec::new();
    }
    let place = Some(PWSTR(names.as_mut_ptr()));
    // SAFETY: the place is as large as Windows has asked for.
    match unsafe {
        GetUserPreferredUILanguages(MUI_LANGUAGE_NAME, &raw mut count, place, &raw mut size)
    } {
        Ok(()) => names
            .split(|sign| *sign == 0)
            .filter(|name| !name.is_empty())
            .map(String::from_utf16_lossy)
            .collect(),
        Err(_) => Vec::new(),
    }
}

/// The strings that Windows gives one by one.
fn listed(strings: &IEnumString) -> Vec<String> {
    let mut all = Vec::new();
    loop {
        let mut one = [PWSTR::null()];
        let mut count = 0;
        // SAFETY: there is room for one string. At the end of the list none is given.
        let _ = unsafe { strings.Next(&mut one, Some(&raw mut count)) };
        if count == 0 || one[0].is_null() {
            return all;
        }
        // SAFETY: Windows has given a string with a zero at its end.
        all.push(String::from_utf16_lossy(unsafe { one[0].as_wide() }));
        // SAFETY: the string belongs to the one who has asked for it, and is not used any more.
        unsafe { CoTaskMemFree(Some(one[0].0.cast())) };
    }
}

#[cfg(test)]
mod tests {
    use super::mistakes;

    /// Whether Windows has the dictionary. The machines of GitHub have the English one only.
    fn has(word: &str, wrong: &str) -> bool {
        mistakes(&[word.to_owned()]).unwrap().is_empty()
            && !mistakes(&[wrong.to_owned()]).unwrap().is_empty()
    }

    #[test]
    fn leaves_right_words_alone() {
        assert_eq!(
            mistakes(&["world".to_owned(), "привет".to_owned()])
                .unwrap()
                .len(),
            0
        );
    }

    #[test]
    fn offers_world_for_swapped_letters() {
        assert!(
            !has("world", "wrold")
                || mistakes(&["wrold".to_owned()]).unwrap()[0].better[0] == "world"
        );
    }

    #[test]
    fn offers_russian_word() {
        assert!(
            !has("привет", "превет")
                || mistakes(&["превет".to_owned()]).unwrap()[0].better[0] == "привет"
        );
    }
}
