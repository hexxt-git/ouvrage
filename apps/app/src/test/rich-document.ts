const image = (digit: number) =>
    `/api/images/5f0c9a52-7a41-4c6e-8a55-0d1b7b1c9e10/9b2f64d0-3c1e-4a77-9d7e-${String(digit).padStart(12, "0")}.png`;

/** One of everything a document can hold. */
export const RICH_DOCUMENT = `# Extension of the emergency department

## 1. Purpose

The hospital extends its emergency department. This document says **what** is expected, *not how*, and points to the [public rules](https://example.com/rules) for the rest.

> [!IMPORTANT]
> The department stays open while the works last.

![Floor plan of the ground floor, with the new wing on the right](${image(1)} "width 420")

## 2. Rooms

### 2.1 Surfaces

<!-- table: widths 150 190 150 142 -->
| Room | What it must hold | Plan | Surface (m²) |
| --- | --- | :---: | ---: |
| Triage | - 2 desks<br>- 1 stretcher<br>  - adjustable | ![Triage](${image(2)} "width 110") | 24 |
| Waiting room | 30 seats<br>**Step-free** access |  | 60 |
| Resuscitation | - [x] Oxygen<br>- [ ] Suction |  | 45 |

#### 2.1.1 How surfaces are counted

Between walls, without the ducts.

### 2.2 Wide table

<!-- table: widths 180 180 180 180 180 -->
| Phase | Start | End | Owner | Remark |
| --- | --- | --- | --- | --- |
| Design | March | June | Architect | Two reviews |
| Works | July | May | Contractor | In three parts |

## 3. Equipment

1. Monitors
2. Ventilators
   1. Adult
   2. Newborn
3. Beds

- [x] List agreed with the ward
- [ ] Budget agreed

\`\`\`
HL7 v2.5 over MLLP, port 2575
\`\`\`

> [!WARNING]
> Monitors older than 2019 can't be connected.

> [!NOTE]
> The list is in annex B.

> A plain quote.

---

## 4. Delivery

The contractor delivers the wing within 14 months.
`;
