function PanelLayout({ children, description, title }) {
  return (
    <section
      className="app-toolbar-panel"
      id="app-toolbar-panel"
      aria-labelledby="app-toolbar-panel-title"
    >
      <h2 className="app-toolbar-panel__title" id="app-toolbar-panel-title">
        {title}
      </h2>
      <p className="app-toolbar-panel__description">{description}</p>
      {children}
    </section>
  );
}

export default PanelLayout;
