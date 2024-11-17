import fs from "fs-extra";
import hbs from "handlebars";
import path from "path";

interface CompileProps {
  templateName: string;
  data?: any;
  dirname?: string;
}

const compile = async (props: CompileProps) => {
  const { templateName, data, dirname } = props;
  if (dirname) {
    const filePath = path.join(
      process.cwd(),
      "src",
      "templates",
      dirname,
      `${templateName}.hbs`
    );
    const html = await fs.readFile(filePath, "utf8");
    return hbs.compile(html)(data);
  } else {
    const filePath = path.join(
      process.cwd(),
      "src",
      "templates",
      `${templateName}.hbs`
    );
    const html = await fs.readFile(filePath, "utf8");
    return hbs.compile(html)(data);
  }
};

export default compile;
