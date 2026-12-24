//! Misspelt words in texts a person types. The dictionaries belong to the system: the program has
//! none of its own and sends nothing anywhere.

use std::error::Error;

mod alphabet;
#[cfg(target_os = "linux")]
mod linux;
#[cfg(target_os = "macos")]
mod mac;
mod shelf;
#[cfg(target_os = "windows")]
mod windows;

pub use shelf::{Dictionary, Mistake, Shelf};

#[cfg(target_os = "linux")]
pub use linux::mistakes;
#[cfg(target_os = "macos")]
pub use mac::mistakes;
#[cfg(target_os = "windows")]
pub use windows::mistakes;

/// A failure to ask the system. It travels between threads, hence `Send + Sync`.
pub type Failure = Box<dyn Error + Send + Sync>;
