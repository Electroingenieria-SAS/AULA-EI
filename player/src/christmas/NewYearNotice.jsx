import React from 'react'
import './newyear-notice.css'

// El 4 de enero no hay nieve, luces, gorros, regalos, popup ni contador.
// Únicamente un saludo institucional integrado en el inicio del Aula.
export default function NewYearNotice() {
  return <section className="aula-newyear-only-notice" role="status"
    aria-label="Mensaje de Feliz Año Nuevo 2027">
    <div className="aula-newyear-only-copy">
      <span className="aula-newyear-only-label">AULA EI <i aria-hidden="true"/> 2027</span>
      <h2>¡Feliz Año Nuevo!</h2>
      <p>Que este nuevo año esté lleno de aprendizaje, oportunidades y logros compartidos.</p>
    </div>
    <strong className="aula-newyear-only-year" aria-hidden="true">2027</strong>
  </section>
}
