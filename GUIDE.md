# Analyst quick guide

Edit only the original Google Sheet. The app has read-only access. Sign in at `/analyst` for **Add record**, **Data quality** and internal next checks. In live mode, **Edit in Sheets** looks up the stable ID again before opening a row. Verify the ID before editing, especially if other analysts are sorting concurrently. Snapshot mode shows imported row numbers only.

1. **Add a company.** Check aliases and parent first. Use **Add record → Companies**. Append inside the table with a new C ID, the operating name, decision, robotics exposure, strategic rationale, six-month scenario, evidence IDs and check date. Keep HQ separate from production sites. Core requires evidence of a robotics connection and material importance. Watch and Context stay outside the public directory.
2. **Classify its products.** Add one P ID per product and category in Roles. Use the company's C ID and copy the exact layer and category IDs from the taxonomy. Record make or buy from that company's perspective, scope and evidence IDs. Category screening decisions do not control directory visibility.
3. **Link a supplier.** In **Add record → Relationships**, select two Core companies and a verb. Check the direction in the preview. Paste the copied row into the first table column on a blank row. Fill in a unique R ID, product, exact model and revision, sourced quantity, evidence status, confidence, limits, evidence IDs and as-of date. The template leaves unspecified cells blank. For a deployment, put the user first and the equipment provider second. Integration alone does not establish a purchase.
4. **Attach evidence.** Add an E ID in Evidence. Include the issuer, source URL, document locator, exact finding, limits and checked date. Add linked IDs and cite the E ID on each supported claim. Separate multiple IDs with commas. For policy, include jurisdiction, status, effective date and affected transaction. Keep proposals distinct from enacted rules.
5. **Update a metric.** Correct an existing observation by M ID. Use a fresh M ID for a new period. Preserve original segment, unit, basis, denominator or geography, source IDs and calculation notes. Use numeric zero only when reported or calculated. Leave unknowns blank. Recalculate formulas before exporting.
6. **Refresh.** After Sheets saves, choose **Refresh data** and check the sync indicator, quality report and affected profile. For a private Excel snapshot, first replace the configured XLSX with a fresh export. A stale warning means the previous successful data remains visible. Do not edit it as if current.

## Update the bundled snapshot

Run `npm run snapshot` with Google Sheets configured, or `npm run snapshot -- private/research.xlsx` with a fresh export. Both write the subscriber data to `data/research.json`. Check the diff for sensitive text, addresses, and links before committing. Anyone can read the file and its Git history. Keep the workbook and `.env.local` private.

The bundled copy changes only when a new snapshot is committed and pulled. **Refresh data** rereads the local file for users without a configured source.
