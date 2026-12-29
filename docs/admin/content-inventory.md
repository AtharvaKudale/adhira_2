# Content inventory

Every piece of content on the public site and the form field that controls it, listed from the form definitions in `src/lib/cms/documents.ts` and `src/lib/cms/catalog.ts`. 239 field definitions reach the website and 45 are for the team only.

## Filled in by the site itself

| What | Where it comes from |
| --- | --- |
| Phone, WhatsApp, email, address and hours, wherever they appear | Business information |
| Counts, filter buttons, form project list, map list | Published properties and the Stage list |
| Domain cards | Property categories with a published photo |
| Price text and facts, when their own fields are empty | The property's numbers |
| Year in the copyright line | Today's date |
| Sitemap, robots.txt, structured data | Published content and SEO settings |

## Protected, not editable

| What | Why |
| --- | --- |
| Fonts, colours, sizes, spacing, animation | The design is locked |
| Colour theme names in the theme switcher | Part of the design. The switcher itself can be hidden in Website settings |
| Screen-reader names of buttons such as "Next photograph" and "Open menu" | Accessibility wording that belongs to the control |
| "Page not found" and "This page did not load" | Shown when content may be unavailable, so they are part of the code |
| The hero, and the enquiry form | Always shown. Their content is editable |
| Terms page, announcement bar, video, downloads for visitors | The site has none. Adding one needs a design decision |

## Managed content

### Business information

Appears: Header menu, contact section, footer, map, WhatsApp buttons and search results.

| Field | Kind | Seen by |
| --- | --- | --- |
| Company name | Text | Website |
| Legal company name | Text | Website |
| Tagline | Text | Team only |
| Company description | Long text | Website |
| RERA information | Text | Team only |
| GST number | Text | Team only |
| Primary phone number | Phone | Website |
| WhatsApp number | Phone | Website |
| Primary email | Email | Website |
| Secondary phone | Phone | Team only |
| Sales phone | Phone | Team only |
| Sales email | Email | Team only |
| Support email | Email | Team only |
| Office address | List of lines | Website |
| City | Text | Website |
| District | Text | Team only |
| State | Text | Website |
| Postal code | Text | Website |
| Country code | Text | Website |
| Place to look up on Google Maps | Text | Website |
| Google Maps link | Web address | Website |
| Google Maps embed | Embed | Website |
| Google Business Profile link | Web address | Website |
| Office hours | Text | Website |
| Opens at | Text | Website |
| Closes at | Text | Website |
| Working days | Several choices | Website |
| Holidays and special hours | Repeating entries | Team only |
| Holidays and special hours: Date | Date | Website |
| Holidays and special hours: What changes | Text | Website |
| Social links | Repeating entries | Website |
| Social links: Name | Text | Website |
| Social links: Address | Web address | Website |
| Other offices | Repeating entries | Team only |
| Other offices: Office name | Text | Website |
| Other offices: Address | Long text | Website |
| Other offices: Phone | Phone | Website |
| Other offices: Email | Email | Website |
| Other offices: Hours | Text | Website |

### Header and navigation

Appears: Top of every page, and the menu on phones. Images: Logo, Browser tab icon.

| Field | Kind | Seen by |
| --- | --- | --- |
| Menu | Repeating entries | Website |
| Menu: Name | Text | Website |
| Menu: Goes to | Section or address | Website |
| Button text | Text | Website |
| Button goes to | Section or address | Website |
| Logo description | Text | Website |
| Skip link | Text | Website |

### Hero

Appears: The first screen of the homepage. Images: one per entry in Slides.

| Field | Kind | Seen by |
| --- | --- | --- |
| Small text above the heading | Text | Website |
| Heading, first line | Text | Website |
| Heading, second line | Text | Website |
| Highlighted end of the heading | Text | Website |
| Description | Long text | Website |
| First button text | Text | Website |
| First button goes to | Section or address | Website |
| Second button text | Text | Website |
| Second button goes to | Section or address | Website |
| Slides | Repeating entries | Website |
| Slides: Name | Text | Team only |
| Slides: Show from | Date and time | Website |
| Slides: Show until | Date and time | Website |
| Change slides automatically | Yes or no | Website |
| Seconds per slide | Number | Website |
| Label on photos that are not of the project | Text | Website |

### Company facts

Appears: The row of figures under the hero.

| Field | Kind | Seen by |
| --- | --- | --- |
| Facts | Repeating entries | Website |
| Facts: Figure | Text | Website |
| Facts: What it means | Text | Website |

### About and leadership

Appears: About section of the homepage. Images: About photo.

| Field | Kind | Seen by |
| --- | --- | --- |
| Small text above the heading | Text | Website |
| Heading | Text | Website |
| Highlighted end of the heading | Text | Website |
| Introduction | Long text | Website |
| Label on the photo | Text | Website |
| Date on the photo | Text | Website |
| Read more button | Text | Website |
| How the company began | Long text | Website |
| Paragraphs | List of lines | Website |
| What we believe | Long text | Website |
| Vision heading | Text | Website |
| Vision | Long text | Website |
| Mission heading | Text | Website |
| Mission | Long text | Website |
| Small text above the team heading | Text | Website |
| Team heading | Text | Website |
| People | Repeating entries | Website |
| People: Name | Text | Website |
| People: Role | Text | Website |

### Projects section

Appears: Texts around the project cards and in the project window.

| Field | Kind | Seen by |
| --- | --- | --- |
| Small text above the heading | Text | Website |
| Heading | Text | Website |
| Highlighted end of the heading | Text | Website |
| Filter that shows everything | Text | Website |
| Button on each card | Text | Website |
| Most projects to show | Number | Website |
| Amenities heading | Text | Website |
| Price label | Text | Website |
| Booking button | Text | Website |
| Directions button | Text | Website |
| Note under plans | Text | Website |

### Domains

Appears: The four picture cards for each kind of land.

| Field | Kind | Seen by |
| --- | --- | --- |
| Small text above the heading | Text | Website |
| Heading | Text | Website |
| Link when a domain has no projects | Text | Website |
| Note under the cards | Text | Website |

### Why Adhira

Appears: Reasons to choose the company.

| Field | Kind | Seen by |
| --- | --- | --- |
| Small text above the heading | Text | Website |
| Heading | Text | Website |
| Reasons | Repeating entries | Website |
| Reasons: Title | Text | Website |
| Reasons: Text | Long text | Website |

### Gallery

Appears: Photo gallery on the homepage. Images: one per entry in Photos.

| Field | Kind | Seen by |
| --- | --- | --- |
| Small text above the heading | Text | Website |
| Heading | Text | Website |
| Note beside the heading | Text | Website |
| Photos | Repeating entries | Website |
| Photos: Name | Text | Team only |

### Buying journey

Appears: Steps from enquiry to ownership.

| Field | Kind | Seen by |
| --- | --- | --- |
| Small text above the heading | Text | Website |
| Heading | Text | Website |
| Steps | Repeating entries | Website |
| Steps: Title | Text | Website |
| Steps: Text | Long text | Website |

### Reviews

Appears: What customers say.

| Field | Kind | Seen by |
| --- | --- | --- |
| Small text above the heading | Text | Website |
| Reviews | Repeating entries | Website |
| Reviews: Customer | Text | Website |
| Reviews: Review | Long text | Website |

### Blogs section

Appears: Texts around the articles.

| Field | Kind | Seen by |
| --- | --- | --- |
| Small text above the heading | Text | Website |
| Heading | Text | Website |
| Button on each article | Text | Website |
| Heading above comparison tables | Text | Website |
| Heading above the ending | Text | Website |
| Button at the end | Text | Website |
| Button goes to | Section or address | Website |

### Locations

Appears: The list of places and the map.

| Field | Kind | Seen by |
| --- | --- | --- |
| Small text above the heading | Text | Website |
| Heading | Text | Website |
| Name for the office | Text | Website |
| Area of the office | Text | Website |
| Directions link | Text | Website |

### Questions

Appears: Frequently asked questions.

| Field | Kind | Seen by |
| --- | --- | --- |
| Small text above the heading | Text | Website |
| Heading | Text | Website |
| Questions | Repeating entries | Website |
| Questions: Question | Text | Website |
| Questions: Answer | Long text | Website |

### Site visit form

Appears: Contact section and enquiry form.

| Field | Kind | Seen by |
| --- | --- | --- |
| Small text above the heading | Text | Website |
| Heading | Text | Website |
| Highlighted end of the heading | Text | Website |
| Introduction | Long text | Website |
| Name field | Text | Website |
| Phone field | Text | Website |
| Example inside the phone field | Text | Website |
| Project field | Text | Website |
| Choice for visitors who are not sure | Text | Website |
| Extra choices after the projects | List of lines | Website |
| Date field | Text | Website |
| Button | Text | Website |
| Note under the button | Long text | Website |
| Note after sending | Long text | Website |
| When the name is missing | Text | Website |
| When the phone number is not valid | Text | Website |
| When the date has passed | Text | Website |
| First line of the WhatsApp message | Text | Website |

### Footer

Appears: Bottom of the page and the chat button. Images: Logo.

| Field | Kind | Seen by |
| --- | --- | --- |
| Company line | Long text | Website |
| Links heading | Text | Website |
| Links | Repeating entries | Website |
| Links: Name | Text | Website |
| Links: Goes to | Section or address | Website |
| Office heading | Text | Website |
| Text before the office hours | Text | Website |
| Social links heading | Text | Website |
| Copyright line | Text | Website |
| Message the chat button starts with | Text | Website |

### Privacy policy

Appears: Opens from the footer.

| Field | Kind | Seen by |
| --- | --- | --- |
| Title | Text | Website |
| Paragraphs | List of lines | Website |

### Order and visibility

Appears: Which sections the homepage shows, and in what order.

| Field | Kind | Seen by |
| --- | --- | --- |
| Sections | Repeating entries | Website |

### Homepage in search and social media

Appears: Search results, and links shared on WhatsApp, Facebook and LinkedIn. Images: Image for shared links.

| Field | Kind | Seen by |
| --- | --- | --- |
| Page title | Text | Website |
| Description | Long text | Website |
| Canonical address | Web address | Website |
| Title when shared | Text | Website |
| Description when shared | Long text | Website |
| Let search engines list this page | Yes or no | Website |
| Let search engines follow its links | Yes or no | Website |
| Include in the sitemap | Yes or no | Website |
| Describe the company to search engines | Yes or no | Website |
| Target phrase | Text | Team only |

### Whole website

Appears: Search and social settings shared by every page. Images: Default image for shared links.

| Field | Kind | Seen by |
| --- | --- | --- |
| Website name | Text | Website |
| Title pattern for properties | Text | Website |
| Default description | Long text | Website |
| Website address | Web address | Website |
| Founded on | Date | Website |
| Areas served | List of lines | Website |
| Google verification code | Text | Website |
| Bing verification code | Text | Website |
| Let search engines list this website | Yes or no | Website |
| Addresses search engines should skip | List of lines | Website |

### Website settings

Appears: How the site and the panel behave.

| Field | Kind | Seen by |
| --- | --- | --- |
| Save enquiries from the website as leads | Yes or no | Website |
| Show the colour theme switcher | Yes or no | Website |
| Show the WhatsApp chat button | Yes or no | Website |
| Give new enquiries to | From a managed list | Team only |
| Sign staff out after (hours) | Number | Team only |
| Ignore the same enquiry sent again within (minutes) | Number | Team only |
| Lead stages you don't use | Several choices | Team only |

### Property

Images: cover, thumbnail, gallery and plans, shared-link picture.

| Field | Kind | Seen by |
| --- | --- | --- |
| Title | Text | Website |
| Subtitle | Text | Website |
| Web address name | Text | Website |
| Reference number | Text | Team only |
| Domain | From a managed list | Website |
| Property type | From a managed list | Website |
| Offered for | Choice | Team only |
| Use | Choice | Team only |
| Short description | Text | Website |
| Full description | Long text | Website |
| Highlights | List of lines | Team only |
| Project name | Text | Team only |
| Builder | From a managed list | Team only |
| Developer | From a managed list | Team only |
| Tags | From a managed list | Team only |
| Internal notes | Long text | Team only |
| Price on request | Yes or no | Website |
| Price as shown | Text | Website |
| Price | Number | Website |
| Starting or minimum price | Number | Website |
| Maximum price | Number | Website |
| Price per square foot | Number | Website |
| Currency | Choice | Website |
| Negotiable | Yes or no | Team only |
| Booking amount | Number | Team only |
| Maintenance per month | Number | Team only |
| Other pricing notes | Long text | Team only |
| Stage | From a managed list | Website |
| Configuration | From a managed list | Website |
| BHK | From a managed list | Website |
| Bedrooms | Number | Website |
| Bathrooms | Number | Website |
| Balconies | Number | Website |
| Measurement unit | Choice | Website |
| Carpet area | Number | Website |
| Built-up area | Number | Website |
| Super built-up area | Number | Website |
| Plot area, from | Number | Website |
| Plot area, to | Number | Website |
| Floor number | Number | Website |
| Total floors | Number | Website |
| Furnishing | From a managed list | Website |
| Facing | Choice | Website |
| Parking | Text | Website |
| Possession date | Date | Website |
| Property age | Text | Website |
| Ownership type | Text | Website |
| RERA registration number | Text | Website |
| RERA number checked by the team | Yes or no | Team only |
| Facts on the website | Repeating entries | Website |
| Facts on the website: Fact | Text | Website |
| Facts on the website: Value | Text | Website |
| Place as shown | Text | Website |
| Place to look up on Google Maps | Text | Website |
| Google Maps link | Web address | Website |
| Google Maps embed | Embed | Website |
| Landmarks and connections | List of lines | Website |
| Complete address | Long text | Team only |
| Building | Text | Team only |
| Location | From a managed list | Team only |
| Area | From a managed list | Team only |
| City | From a managed list | Team only |
| District | Text | Team only |
| State | Text | Team only |
| Postal code | Text | Team only |
| Country | Text | Team only |
| Latitude | Number | Team only |
| Longitude | Number | Team only |
| List under Locations with a map | Yes or no | Website |
| Amenities | From a managed list | Website |
| Property video | Embed | Team only |
| Virtual or 360° tour | Embed | Team only |
| Search title | Text | Website |
| Search description | Long text | Website |
| Canonical address | Web address | Website |
| Title when shared | Text | Website |
| Description when shared | Long text | Website |
| Let search engines list it | Yes or no | Website |
| Include in the sitemap | Yes or no | Website |
| Target phrase | Text | Team only |

### Article

| Field | Kind | Seen by |
| --- | --- | --- |
| Title | Text | Website |
| Short title on the card | Text | Website |
| Topic | Text | Website |
| Introduction | Long text | Website |
| Parts | Repeating entries | Website |
| Parts: Heading | Text | Website |
| Parts: Text | Long text | Website |
| Parts: Bullet points | List of lines | Website |
| Parts: Small note | Long text | Website |
| Comparison table | Table | Website |
| Ending | Long text | Website |
