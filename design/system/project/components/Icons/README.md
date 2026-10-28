# Icons

Every icon Tripper uses: inline stroke SVG on a 24×24 grid, recoloured with CSS `color`.

Wrap each in `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="…" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">`. Transport uses stroke 1.8, actions 2, pager arrows 2.2. Set `aria-hidden` and label the button instead.

| Name | Stroke | Inner markup |
| --- | --- | --- |
| `ferry` | 1.8 | `<path d="M3 18c1.5 1.2 3 1.2 4.5 0s3-1.2 4.5 0 3 1.2 4.5 0 3-1.2 4.5 0"></path><path d="M5 15l-1.2-4.5h16.4L19 15"></path><path d="M12 10.5V4"></path><path d="M9 7h6"></path>` |
| `flight` | 1.8 | `<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"></path>` |
| `bus` | 1.8 | `<rect x="4" y="3" width="16" height="15" rx="2"></rect><path d="M4 11h16"></path><path d="M8 18v3"></path><path d="M16 18v3"></path>` |
| `van` | 1.8 | `<path d="M2 15V7h12l5 5h3v3"></path><path d="M2 15h20"></path><circle cx="7" cy="16.5" r="1.8"></circle><circle cx="17" cy="16.5" r="1.8"></circle>` |
| `taxi` | 1.8 | `<path d="M5 17h14v-5l-2-5H7l-2 5z"></path><circle cx="8" cy="17" r="1.6"></circle><circle cx="16" cy="17" r="1.6"></circle><path d="M10 4h4"></path>` |
| `train` | 1.8 | `<rect x="6" y="3" width="12" height="14" rx="3"></rect><path d="M6 11h12"></path><path d="M9 17l-2 4"></path><path d="M15 17l2 4"></path>` |
| `directions` | 2 | `<path d="M3 11l18-8-8 18-2-8-8-2z"></path>` |
| `call` | 2 | `<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"></path>` |
| `map` | 2 | `<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"></path><circle cx="12" cy="10" r="2.5"></circle>` |
| `whatsapp` | 2 | `<path d="M20 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20l1.2-4.2A8.5 8.5 0 1 1 20 11.5z"></path><path d="M9 8.5c0 3.5 2.5 6.5 6 6.5l1-1.5-2-1-1 .8c-1-.4-2-1.4-2.4-2.4l.8-1-1-2L9 8.5z"></path>` |
| `file` | 2 | `<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"></path><path d="M14 3v5h5"></path><path d="M9 13h6"></path><path d="M9 17h4"></path>` |
| `upload` | 2 | `<path d="M12 16V4"></path><path d="M7 9l5-5 5 5"></path><path d="M5 20h14"></path>` |
| `copy` | 2 | `<rect x="9" y="9" width="11" height="11" rx="2"></rect><path d="M5 15V6a2 2 0 0 1 2-2h9"></path>` |
| `share` | 2 | `<circle cx="18" cy="5" r="2.5"></circle><circle cx="6" cy="12" r="2.5"></circle><circle cx="18" cy="19" r="2.5"></circle><path d="M8.2 10.7l7.6-4.4M8.2 13.3l7.6 4.4"></path>` |
| `tick` | 2.2 | `<path d="M5 12.5l4.5 4.5L19 7"></path>` |
| `saved` | 2 | `<path d="M6 3.5h12v17l-6-4.2-6 4.2z"></path>` |
| `food` | 2 | `<path d="M5 3v5a2.5 2.5 0 0 0 5 0V3"></path><path d="M7.5 8.5V21"></path><path d="M17 3c-1.6 1.5-2.4 3.4-2.4 5.6 0 1.8.9 2.9 2.4 3.1V21"></path>` |
| `entertainment` | 2 | `<path d="M3.5 7.5h17v3a1.8 1.8 0 0 0 0 3.6v3h-17v-3a1.8 1.8 0 0 0 0-3.6z"></path><path d="M14.5 8.5v1.5M14.5 11.25v1.5M14.5 14v1.5"></path>` |
| `sights` | 2 | `<path d="M12 2.5l3.2 5.5H8.8z"></path><path d="M6.5 8h11l2 6h-15z"></path><path d="M3.5 21h17"></path><path d="M9.5 21v-4.5h5V21"></path>` |
| `shopping` | 2 | `<path d="M5.5 8h13l-1.2 12.5H6.7z"></path><path d="M9 8V5.8a3 3 0 0 1 6 0V8"></path>` |
| `outdoors` | 2 | `<circle cx="17.5" cy="6" r="2.6"></circle><path d="M2 20l6.5-9.5 4.2 5.6 2.8-3.7 6.5 7.6z"></path>` |
| `activity` | 2 | `<path d="M12 2.5l2.4 6.1 6.1 2.4-6.1 2.4L12 19.5l-2.4-6.1L3.5 11l6.1-2.4z"></path>` |
| `search` | 2 | `<circle cx="11" cy="11" r="6.5"></circle><path d="M16 16l4.5 4.5"></path>` |
| `list` | 2 | `<path d="M8 6.5h12"></path><path d="M8 12h12"></path><path d="M8 17.5h12"></path><path d="M4 6.5h.01M4 12h.01M4 17.5h.01"></path>` |
| `close` | 2.2 | `<path d="M6 6l12 12M18 6L6 18"></path>` |
| `cash` | 2 | `<rect x="2.5" y="6" width="19" height="12" rx="2"></rect><circle cx="12" cy="12" r="2.6"></circle><path d="M6 9.5h.01M18 14.5h.01"></path>` |
| `clock` | 2 | `<circle cx="12" cy="12" r="8.5"></circle><path d="M12 7.5V12l3 2"></path>` |
| `locate` | 2 | `<circle cx="12" cy="12" r="4"></circle><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"></path>` |
| `passport` | 2 | `<rect x="5" y="2.5" width="14" height="19" rx="2"></rect><circle cx="12" cy="10" r="3.2"></circle><path d="M8.5 16.5h7"></path>` |
| `arrival` | 2 | `<rect x="3.5" y="4.5" width="17" height="15" rx="2"></rect><path d="M7 8.5h3.5V12H7z"></path><path d="M14 8.5h3"></path><path d="M14 11.5h3"></path><path d="M7 15.5h10"></path>` |
| `insurance` | 2 | `<path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z"></path><path d="M9 12l2 2 4-4"></path>` |
| `licence` | 2 | `<rect x="3" y="5" width="18" height="14" rx="2"></rect><circle cx="8.5" cy="10.5" r="2"></circle><path d="M5.8 15.5c.6-1.3 1.6-2 2.7-2s2.1.7 2.7 2"></path><path d="M14 10h4"></path><path d="M14 13.5h3"></path>` |
| `status` | 2 | `<path d="M3 12h4l3-8 4 16 3-8h4"></path>` |
| `link` | 2 | `<path d="M14 4h6v6"></path><path d="M20 4l-9 9"></path><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"></path>` |
| `add` | 2 | `<path d="M12 5v14"></path><path d="M5 12h14"></path>` |
| `bed` | 2 | `<path d="M3 18V8"></path><path d="M3 13h18v5"></path><path d="M21 13v-2a3 3 0 0 0-3-3h-7v5"></path><circle cx="7" cy="11" r="1.6"></circle>` |
| `rest` | 2 | `<circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"></path>` |
| `note` | 2 | `<path d="M12 3v18"></path><path d="M5 6h11l3 3-3 3H5z"></path>` |
| `down` | 2.2 | `<path d="M6 9l6 6 6-6"></path>` |
| `prev` | 2.2 | `<path d="M15 6l-6 6 6 6"></path>` |
| `next` | 2.2 | `<path d="M9 6l6 6-6 6"></path>` |

- Never use emoji in place of an icon.
- A new mode needs a new icon drawn the same way before it ships.
