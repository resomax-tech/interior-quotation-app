export default function Footer() {
  return (
    <footer className="bg-primary text-white">
      <div className="container mx-auto flex flex-col gap-2 px-6 py-8 text-sm text-gray-400 md:flex-row md:items-center md:justify-between md:px-12">
        <p>© {new Date().getFullYear()} Itivas Interiors · Internal quotation tool</p>
        <p>
          itivasinteriors@gmail.com · +91 98666 66987 · Hitech City, Hyderabad
        </p>
      </div>
    </footer>
  );
}
