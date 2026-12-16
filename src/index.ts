import {
  JupyterFrontEnd,
  JupyterFrontEndPlugin,
  LabShell
} from '@jupyterlab/application';

import { MainAreaWidget } from '@jupyterlab/apputils';
import { URLExt } from '@jupyterlab/coreutils';
import { INotebookTracker } from '@jupyterlab/notebook';
import { ServerConnection } from '@jupyterlab/services';
import { ISettingRegistry } from '@jupyterlab/settingregistry';
import { Widget } from '@lumino/widgets';

import { createAppWidget } from './AppWidget';

export const OPEN_DASHBOARD_COMMAND = 'dsc10-tutor-jlab:open-dashboard';

const plugin: JupyterFrontEndPlugin<void> = {
  id: 'dsc10-tutor-jlab-frontend:plugin',
  description: 'AI Tutor for DSC 10',
  autoStart: true,
  requires: [INotebookTracker],
  optional: [ISettingRegistry],
  activate: (
    app: JupyterFrontEnd,
    notebookTracker: INotebookTracker,
    settingRegistry: ISettingRegistry | null
  ) => {
    console.log('JupyterLab extension dsc10-tutor-jlab-frontend is activated!');

    let dashboardWidget: MainAreaWidget<Widget> | null = null;

    app.commands.addCommand(OPEN_DASHBOARD_COMMAND, {
      label: 'ChatSight Dashboard',
      caption: 'Open the ChatSight student dashboard',
      execute: () => {
        const settings = ServerConnection.makeSettings();
        const dashboardUrl = URLExt.join(
          settings.baseUrl,
          'dsc10-tutor-jlab-backend',
          'chatsight',
          'app/'
        );

        if (dashboardWidget && !dashboardWidget.isDisposed) {
          const iframe = dashboardWidget.content.node.querySelector('iframe');
          if (iframe) {
            iframe.src = `${dashboardUrl}?t=${Date.now()}`;
          }
          app.shell.activateById(dashboardWidget.id);
          return;
        }

        const content = new Widget();
        content.addClass('jp-ChatSightDashboardContainer');
        content.node.style.height = '100%';
        content.node.style.width = '100%';
        const iframe = document.createElement('iframe');
        iframe.title = 'ChatSight Dashboard';
        iframe.src = dashboardUrl;
        iframe.style.width = '100%';
        iframe.style.height = '100%';
        iframe.style.border = '0';
        content.node.appendChild(iframe);

        dashboardWidget = new MainAreaWidget({ content });
        dashboardWidget.id = 'chatsight-dashboard-widget';
        dashboardWidget.title.label = 'ChatSight Dashboard';
        dashboardWidget.title.closable = true;
        dashboardWidget.disposed.connect(() => {
          dashboardWidget = null;
        });

        app.shell.add(dashboardWidget, 'main');
        app.shell.activateById(dashboardWidget.id);
      }
    });

    if (settingRegistry) {
      settingRegistry
        .load(plugin.id)
        .then(settings => {
          console.log(
            'dsc10-tutor-jlab-frontend settings loaded:',
            settings.composite
          );
        })
        .catch(reason => {
          console.error(
            'Failed to load settings for dsc10-tutor-jlab-frontend.',
            reason
          );
        });
    }

    // Attach app to the right-hand sidebar!
    // TODO: we should set a min-width so the sidebar can't be dragged to 0 width
    const widget = new MainAreaWidget({
      content: createAppWidget({ notebookTracker, commands: app.commands })
    });
    widget.id = 'chatbot-widget';
    widget.title.label = 'AI Tutor';
    widget.title.closable = true;

    const labShell = app.shell as LabShell;
    labShell.add(widget, 'right');
    labShell.activateById(widget.id);
    labShell.expandRight();

    // requestAPI<any>('get-example')
    //   .then(data => {
    //     console.log(data);
    //   })
    //   .catch(reason => {
    //     console.error(
    //       `The dsc10_tutor_jlab_backend server extension appears to be missing.\n${reason}`
    //     );
    //   });
  }
};

export default plugin;
