#!/usr/bin/env node

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { fixPack, validatePack } from "./index.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function printHelp() {
  console.log(`Usage: validate-pack [options] <path-to-json-file...>

Options:
  --fix       Automatically fix common issues and write back to file
  --strict    Treat warnings as validation failures (exit code 1)
  --pedantic  Promote informational linguistic lints to warnings
  --json      Output machine-readable JSON validation report
  --help      Show this help message`);
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    printHelp();
    process.exit(0);
  }

  const fixFlag = args.includes("--fix");
  const strictFlag = args.includes("--strict");
  const pedanticFlag = args.includes("--pedantic");
  const jsonFlag = args.includes("--json");
  const filePaths = args.filter((arg) => !arg.startsWith("-"));

  if (filePaths.length === 0) {
    // Attempt to locate packages/lang-am/am.json relative to workspace root
    const defaultPath = path.resolve(__dirname, "../../lang-am/am.json");
    if (!fs.existsSync(defaultPath)) {
      if (!jsonFlag) printHelp();
      process.exit(1);
    }
    filePaths.push(defaultPath);
  }

  let hasFailure = false;
  const jsonReports: Array<Record<string, any>> = [];

  for (const filePath of filePaths) {
    if (!jsonFlag) {
      console.log(`Validating language pack at: ${filePath}`);
    }

    let pack: any;
    try {
      const rawContent = fs.readFileSync(filePath, "utf8");
      pack = JSON.parse(rawContent);
    } catch (error: any) {
      hasFailure = true;
      if (jsonFlag) {
        jsonReports.push({
          file: filePath,
          isValid: false,
          errors: [`Error reading/parsing JSON file: ${error.message}`],
          warnings: [],
          info: [],
        });
      } else {
        console.error(`Error reading/parsing JSON file (${filePath}): ${error.message}`);
      }
      continue;
    }

    let fixedCount = 0;
    if (fixFlag) {
      const fixed = fixPack(pack);
      fixedCount = fixed.fixedCount;
      if (fixedCount > 0) {
        try {
          fs.writeFileSync(filePath, `${JSON.stringify(fixed.fixedPack, null, 4)}\n`, "utf8");
          pack = fixed.fixedPack;
          if (!jsonFlag) {
            console.log(`\n🔧 Fixing pack: resolved ${fixedCount} issues/duplicates.`);
            console.log(`Saved fixed pack back to ${filePath}\n`);
          }
        } catch (error: any) {
          hasFailure = true;
          const msg = `Error saving fixed pack (${filePath}): ${error.message}`;
          if (jsonFlag) {
            jsonReports.push({
              file: filePath,
              fixedCount: 0,
              isValid: false,
              errors: [msg],
              warnings: [],
              info: [],
            });
          } else {
            console.error(msg);
          }
          continue;
        }
      } else if (!jsonFlag) {
        console.log("\nNo fixable issues found.\n");
      }
    }

    const result = validatePack(pack, { pedantic: pedanticFlag });
    const strictFailed = strictFlag && result.warnings.length > 0;
    if (!result.isValid || strictFailed) {
      hasFailure = true;
    }

    if (jsonFlag) {
      jsonReports.push({
        file: filePath,
        fixedCount,
        isValid: result.isValid && !strictFailed,
        errors: result.errors,
        warnings: result.warnings,
        info: result.info,
      });
      continue;
    }

    if (result.warnings.length > 0) {
      console.log("\n⚠️  Warnings:");
      for (const warn of result.warnings) {
        console.log(`  - ${warn}`);
      }
    }

    if (pedanticFlag && result.info.length > 0) {
      console.log(`\nℹ️  Info diagnostics (${result.info.length}) included in warnings.`);
    }

    if (result.errors.length > 0) {
      console.error("\n❌ Errors found during validation:");
      for (const err of result.errors) {
        console.error(`  - ${err}`);
      }
      console.log("\nValidation FAILED.");
    } else if (strictFailed) {
      console.error("\n❌ Validation FAILED under --strict due to warnings.");
    } else {
      console.log("\n✅ Validation PASSED! No schema errors or cyclic mappings found.");
    }
  }

  if (jsonFlag) {
    const output = jsonReports.length === 1 ? jsonReports[0] : { results: jsonReports };
    console.log(JSON.stringify(output, null, 2));
  }

  process.exit(hasFailure ? 1 : 0);
}

main();
