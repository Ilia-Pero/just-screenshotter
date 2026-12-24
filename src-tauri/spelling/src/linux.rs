//! Dictionaries of Linux, through Enchant. The web view needs the same library, so it is always
//! there; it is opened by its name in order not to ask those who build the program for one more
//! package. The dictionaries themselves are in packages such as `hunspell-ru`.

#![allow(unsafe_code)]

use std::ffi::{c_char, c_int, c_void, CStr, CString};
use std::rc::Rc;

use libloading::{Library, Symbol};

use crate::alphabet::chosen;
use crate::shelf::{Dictionary, Mistake, Shelf};
use crate::Failure;

/// The library of the second version, whose functions have not changed since 2017.
const LIBRARY: &str = "libenchant-2.so.2";

/// Countries whose spelling is meant if a person has not said otherwise.
const USUAL: [&str; 2] = ["en_US", "ru_RU"];

type Tell = unsafe extern "C" fn(
    tag: *const c_char,
    provider: *const c_char,
    about: *const c_char,
    file: *const c_char,
    list: *mut c_void,
);

/// Those of the words that are misspelt.
///
/// # Errors
///
/// There is no Enchant.
pub fn mistakes(words: &[String]) -> Result<Vec<Mistake>, Failure> {
    let broker = Rc::new(Broker::new()?);
    let wishes: Vec<String> = ["LC_ALL", "LC_CTYPE", "LANG"]
        .into_iter()
        .filter_map(|name| std::env::var(name).ok())
        .filter_map(|tag| tag.split('.').next().map(str::to_owned))
        .chain(USUAL.map(str::to_owned))
        .collect();
    let mut books = Vec::new();
    for tag in chosen(&broker.tags()?, &wishes) {
        if let Some(book) = Broker::book(&broker, &tag)? {
            books.push((tag, book));
        }
    }
    Shelf::new(books).mistakes(words)
}

/// The library and its state.
struct Broker {
    library: Library,
    state: *mut c_void,
}

impl Broker {
    fn new() -> Result<Broker, Failure> {
        // SAFETY: opening Enchant runs nothing but its own initialisation.
        let library = unsafe { Library::new(LIBRARY) }?;
        // SAFETY: the function is declared so in `enchant.h`.
        let state = unsafe {
            library.get::<unsafe extern "C" fn() -> *mut c_void>(b"enchant_broker_init\0")?()
        };
        Ok(Broker { library, state })
    }

    /// Tags of the dictionaries that are installed.
    fn tags(&self) -> Result<Vec<String>, Failure> {
        let mut tags: Vec<String> = Vec::new();
        // SAFETY: the function is declared so in `enchant.h`.
        let list: Symbol<'_, unsafe extern "C" fn(*mut c_void, Tell, *mut c_void)> =
            unsafe { self.library.get(b"enchant_broker_list_dicts\0") }?;
        // SAFETY: the list is alive until the call returns, and only `keep` writes into it.
        unsafe { list(self.state, keep, (&raw mut tags).cast()) };
        tags.sort();
        tags.dedup();
        Ok(tags)
    }

    /// The dictionary with the tag. Nothing if it does not open.
    fn book(broker: &Rc<Broker>, tag: &str) -> Result<Option<Book>, Failure> {
        let name = CString::new(tag)?;
        // SAFETY: the function is declared so in `enchant.h`.
        let ask: Symbol<'_, unsafe extern "C" fn(*mut c_void, *const c_char) -> *mut c_void> =
            unsafe { broker.library.get(b"enchant_broker_request_dict\0") }?;
        // SAFETY: the state and the name are alive.
        let state = unsafe { ask(broker.state, name.as_ptr()) };
        Ok((!state.is_null()).then(|| Book {
            broker: Rc::clone(broker),
            state,
        }))
    }
}

impl Drop for Broker {
    fn drop(&mut self) {
        // SAFETY: the function is declared so in `enchant.h`, and the books are closed by now.
        if let Ok(free) = unsafe {
            self.library
                .get::<unsafe extern "C" fn(*mut c_void)>(b"enchant_broker_free\0")
        } {
            unsafe { free(self.state) };
        }
    }
}

/// Remembers the tag of one dictionary.
unsafe extern "C" fn keep(
    tag: *const c_char,
    _provider: *const c_char,
    _about: *const c_char,
    _file: *const c_char,
    list: *mut c_void,
) {
    // SAFETY: `tags` passes its own list, and Enchant passes a string with a zero at its end.
    unsafe {
        (*list.cast::<Vec<String>>()).push(CStr::from_ptr(tag).to_string_lossy().into_owned());
    }
}

/// A dictionary of one language.
struct Book {
    broker: Rc<Broker>,
    state: *mut c_void,
}

impl Dictionary for Book {
    fn holds(&self, word: &str) -> Result<bool, Failure> {
        // SAFETY: the function is declared so in `enchant.h`.
        let check: Symbol<'_, unsafe extern "C" fn(*mut c_void, *const c_char, isize) -> c_int> =
            unsafe { self.broker.library.get(b"enchant_dict_check\0") }?;
        // SAFETY: the word is alive, and its length is given. A positive answer means a mistake, and
        // a negative one a failure, which is not a reason to blame the word.
        Ok(unsafe { check(self.state, word.as_ptr().cast(), word.len().cast_signed()) } <= 0)
    }

    fn better(&self, word: &str) -> Result<Vec<String>, Failure> {
        // SAFETY: the functions are declared so in `enchant.h`.
        let suggest: Symbol<
            '_,
            unsafe extern "C" fn(*mut c_void, *const c_char, isize, *mut usize) -> *mut *mut c_char,
        > = unsafe { self.broker.library.get(b"enchant_dict_suggest\0") }?;
        // SAFETY: the same.
        let free: Symbol<'_, unsafe extern "C" fn(*mut c_void, *mut *mut c_char)> =
            unsafe { self.broker.library.get(b"enchant_dict_free_string_list\0") }?;
        let mut count = 0;
        // SAFETY: the word and the place for the count are alive.
        let list = unsafe {
            suggest(
                self.state,
                word.as_ptr().cast(),
                word.len().cast_signed(),
                &raw mut count,
            )
        };
        if list.is_null() {
            return Ok(Vec::new());
        }
        // SAFETY: Enchant has given a list of so many strings, and it is freed after they are copied.
        unsafe {
            let words = (0..count)
                .map(|index| {
                    CStr::from_ptr(*list.add(index))
                        .to_string_lossy()
                        .into_owned()
                })
                .collect();
            free(self.state, list);
            Ok(words)
        }
    }
}

impl Drop for Book {
    fn drop(&mut self) {
        // SAFETY: the function is declared so in `enchant.h`, and the book is not used any more.
        if let Ok(free) = unsafe {
            self.broker
                .library
                .get::<unsafe extern "C" fn(*mut c_void, *mut c_void)>(
                    b"enchant_broker_free_dict\0",
                )
        } {
            unsafe { free(self.broker.state, self.state) };
        }
    }
}

#[cfg(test)]
mod tests {
    use super::{mistakes, Broker};

    /// Whether the English dictionary is installed. Not all machines have it.
    fn english() -> bool {
        Broker::new()
            .unwrap()
            .tags()
            .unwrap()
            .iter()
            .any(|tag| tag.starts_with("en"))
    }

    #[test]
    fn leaves_right_word_alone() {
        assert_eq!(mistakes(&["world".to_owned()]).unwrap().len(), 0);
    }

    #[test]
    fn finds_misspelt_word() {
        assert_eq!(
            mistakes(&["wrold".to_owned()])
                .unwrap()
                .first()
                .map(|mistake| mistake.better[0].clone()),
            english().then(|| "world".to_owned())
        );
    }
}
