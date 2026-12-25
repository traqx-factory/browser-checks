# Wireframe Keeper browser checks

Public checks for [Wireframe Keeper](https://traqxuser.gumroad.com/l/wireframe-keeper), by TRAQX Software.

Wireframe Keeper is one HTML file. It opens wireframe projects on your own computer and saves them as pages, pictures and editable files. These checks open it in real browsers on Linux, Windows and Mac, with the network off, and confirm that:

- the page opens from disk with no errors and asks the internet for nothing
- a project, or a zip of a folder, loads and the zip downloads
- the zip unpacks with the computer's own tools
- its board pages, links, search and pictures work
- its Excalidraw files open in Excalidraw

All the wireframes are made up. This repository holds only the checks, not the tool. Made with AI help.

## Ledger Errands

`errands.mjs` does the same for [Ledger Errands](https://traqxuser.gumroad.com/l/ledger-errands): it runs the tool's four jobs, offline, on the made-up samples that come with it, then opens the draft emails with a separate mail reader (`eml.py`). The tool and its samples aren't in this repository either.
