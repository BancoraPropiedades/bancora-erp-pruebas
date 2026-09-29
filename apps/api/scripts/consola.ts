/**
 * Entrada por consola para los scripts de administración de Usuarios —
 * sin dependencias nuevas. `preguntarOculto` no muestra lo que se tipea
 * (contraseñas), para que no quede en pantalla ni en el historial.
 */
import { createInterface } from 'node:readline';

export function preguntar(pregunta: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) =>
    rl.question(pregunta, (respuesta) => {
      rl.close();
      resolve(respuesta.trim());
    }),
  );
}

export function preguntarOculto(pregunta: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  const salida = rl as unknown as { _writeToOutput: (texto: string) => void; output: NodeJS.WriteStream };
  let silenciar = false;
  salida._writeToOutput = (texto: string) => {
    if (!silenciar) salida.output.write(texto);
  };
  return new Promise((resolve) => {
    rl.question(pregunta, (respuesta) => {
      rl.close();
      process.stdout.write('\n');
      resolve(respuesta);
    });
    silenciar = true;
  });
}
