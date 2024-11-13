import fs from "fs-extra";
import hbs from "handlebars";
import path from "path";

const compile = async (templateName: string, data?: any) => {
  const filePath = path.join(
    process.cwd(),
    "src",
    "templates",
    `${templateName}.hbs`
  );
  const html = await fs.readFile(filePath, "utf8");
  return hbs.compile(html)(data);
};

export default compile;
